from datetime import datetime, timezone
import threading
from typing import Any, Optional


class VesselStorage:
    def __init__(self, stale_threshold_seconds: int = 7200):
        self._lock = threading.Lock()
        self._vessels: dict[int, dict[str, Any]] = {}
        self.stale_threshold_seconds = stale_threshold_seconds
        self._stop_cleanup = threading.Event()
        self._cleanup_thread: Optional[threading.Thread] = None
        self.start_periodic_cleanup()

    def start_periodic_cleanup(self) -> None:
        if self._cleanup_thread and self._cleanup_thread.is_alive():
            return
        self._stop_cleanup.clear()
        def cleanup_loop():
            while not self._stop_cleanup.wait(300.0):  # run every 5 minutes
                with self._lock:
                    self._cleanup_stale_unlocked()
        self._cleanup_thread = threading.Thread(target=cleanup_loop, daemon=True)
        self._cleanup_thread.start()

    def stop_periodic_cleanup(self) -> None:
        self._stop_cleanup.set()
        if self._cleanup_thread and self._cleanup_thread.is_alive():
            self._cleanup_thread.join(timeout=1.0)

    def _get_or_create_vessel_unlocked(self, mmsi: int) -> dict[str, Any]:
        if mmsi not in self._vessels:
            self._vessels[mmsi] = {
                "mmsi": mmsi,
                "name": None,
                "latitude": None,
                "longitude": None,
                "speed": None,
                "course": None,
                "heading": None,
                "vessel_type": None,
                "callsign": None,
                "imo": None,
                "destination": None,
                "draught": None,
                "updated_at": None,
                "position_updated_at": None,
                "static_updated_at": None,
                "source": "Kystverket AIS",
            }
        return self._vessels[mmsi]

    def upsert_position(
        self,
        mmsi: int,
        latitude: Optional[float],
        longitude: Optional[float],
        speed: Optional[float],
        course: Optional[float],
        heading: Optional[int],
    ) -> None:
        now = datetime.now(timezone.utc)
        with self._lock:
            v = self._get_or_create_vessel_unlocked(mmsi)
            
            # Only update coordinates and position_updated_at when both are valid and within range
            if latitude is not None and longitude is not None:
                if -90.0 <= latitude <= 90.0 and -180.0 <= longitude <= 180.0:
                    v["latitude"] = latitude
                    v["longitude"] = longitude
                    v["position_updated_at"] = now

            if speed is not None and 0.0 <= speed < 102.3:
                v["speed"] = speed
            if course is not None and 0.0 <= course < 360.0:
                v["course"] = course
            if heading is not None and 0 <= heading <= 359:
                v["heading"] = heading

            v["updated_at"] = now

    def upsert_static(
        self,
        mmsi: int,
        name: Optional[str] = None,
        callsign: Optional[str] = None,
        imo: Optional[int] = None,
        vessel_type: Optional[int] = None,
        destination: Optional[str] = None,
        draught: Optional[float] = None,
    ) -> None:
        now = datetime.now(timezone.utc)
        with self._lock:
            v = self._get_or_create_vessel_unlocked(mmsi)

            if name:
                cleaned_name = name.strip().replace("@", "").strip()
                if cleaned_name:
                    v["name"] = cleaned_name
            if callsign:
                cleaned_cs = callsign.strip().replace("@", "").strip()
                if cleaned_cs:
                    v["callsign"] = cleaned_cs
            if imo is not None and imo > 0:
                v["imo"] = imo
            if vessel_type is not None:
                v["vessel_type"] = vessel_type
            if destination is not None:
                cleaned_dest = destination.strip().replace("@", "").strip()
                v["destination"] = cleaned_dest if cleaned_dest else None
            if draught is not None and draught > 0:
                v["draught"] = draught

            v["static_updated_at"] = now
            v["updated_at"] = now

    def get_vessel(self, mmsi: int) -> Optional[dict[str, Any]]:
        with self._lock:
            self._cleanup_stale_unlocked()
            v = self._vessels.get(mmsi)
            if v:
                return dict(v)
            return None

    def get_all_vessels(self) -> list[dict[str, Any]]:
        with self._lock:
            self._cleanup_stale_unlocked()
            return [dict(v) for v in self._vessels.values()]

    def _cleanup_stale_unlocked(self) -> None:
        now = datetime.now(timezone.utc).timestamp()
        stale_keys = []
        for mmsi, v in self._vessels.items():
            updated = v.get("updated_at")
            if updated:
                age = now - updated.timestamp()
                if age > self.stale_threshold_seconds:
                    stale_keys.append(mmsi)
            else:
                stale_keys.append(mmsi)
        for k in stale_keys:
            del self._vessels[k]


# Global storage instance
vessel_storage = VesselStorage()
