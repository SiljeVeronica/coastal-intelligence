from datetime import datetime, timezone
import os
import sqlite3
import threading
from typing import Any, Optional


class VesselStorage:
    def __init__(self, db_path: str = "backend/vessels.db", stale_threshold_seconds: int = 7200):
        self._lock = threading.Lock()
        self._db_path = db_path
        self._vessels: dict[int, dict[str, Any]] = {}
        self._dirty_mmsis: set[int] = set()
        self.stale_threshold_seconds = stale_threshold_seconds
        
        self._stop_event = threading.Event()
        self._background_thread: Optional[threading.Thread] = None

        os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)
        self._init_db()
        self._load_from_db()
        self.start_background_worker()

    def _get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, timeout=30.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._get_connection() as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS vessels (
                    mmsi INTEGER PRIMARY KEY,
                    name TEXT,
                    latitude REAL,
                    longitude REAL,
                    speed REAL,
                    course REAL,
                    heading INTEGER,
                    vessel_type INTEGER,
                    callsign TEXT,
                    imo INTEGER,
                    destination TEXT,
                    draught REAL,
                    updated_at TEXT,
                    position_updated_at TEXT,
                    static_updated_at TEXT,
                    source TEXT
                )
            """)
            conn.commit()

    def _load_from_db(self) -> None:
        now = datetime.now(timezone.utc).timestamp()
        with self._lock, self._get_connection() as conn:
            cursor = conn.execute("SELECT * FROM vessels")
            for row in cursor:
                d = dict(row)
                # Parse datetime fields
                for dt_field in ("updated_at", "position_updated_at", "static_updated_at"):
                    if d.get(dt_field):
                        try:
                            d[dt_field] = datetime.fromisoformat(d[dt_field])
                        except Exception:
                            d[dt_field] = None
                    else:
                        d[dt_field] = None

                # Check stale threshold on load
                updated = d.get("updated_at")
                is_stale = False
                if updated:
                    if (now - updated.timestamp()) > self.stale_threshold_seconds:
                        is_stale = True
                else:
                    is_stale = True

                if not is_stale:
                    mmsi = d["mmsi"]
                    # Distinguish cached position source
                    base_source = d.get("source") or "Kystverket AIS"
                    if "(Cached)" not in base_source:
                        d["source"] = f"{base_source} (Cached)"
                    self._vessels[mmsi] = d

            # Clean up stale records from DB as well
            self._cleanup_stale_unlocked_db(conn, now)

    def _cleanup_stale_unlocked_db(self, conn: sqlite3.Connection, now: float) -> None:
        stale_threshold = self.stale_threshold_seconds
        conn.execute("""
            DELETE FROM vessels 
            WHERE updated_at IS NULL 
               OR (julianday('now') - julianday(updated_at)) * 86400 > ?
        """, (stale_threshold,))
        conn.commit()

    def start_background_worker(self) -> None:
        if self._background_thread and self._background_thread.is_alive():
            return
        self._stop_event.clear()

        def worker_loop():
            while not self._stop_event.wait(5.0):  # flush dirty records every 5s and check cleanup
                self.flush()
                with self._lock:
                    now = datetime.now(timezone.utc).timestamp()
                    self._cleanup_stale_unlocked(now)

        self._background_thread = threading.Thread(target=worker_loop, daemon=True)
        self._background_thread.start()

    def stop_background_worker(self) -> None:
        self._stop_event.set()
        self.flush()
        if self._background_thread and self._background_thread.is_alive():
            self._background_thread.join(timeout=2.0)

    def flush(self) -> None:
        with self._lock:
            if not self._dirty_mmsis:
                return
            mmsis_to_save = list(self._dirty_mmsis)
            self._dirty_mmsis.clear()
            vessels_snapshot = [dict(self._vessels[m]) for m in mmsis_to_save if m in self._vessels]

        if not vessels_snapshot:
            return

        try:
            with self._get_connection() as conn:
                for v in vessels_snapshot:
                    conn.execute("""
                        INSERT OR REPLACE INTO vessels 
                        (mmsi, name, latitude, longitude, speed, course, heading, vessel_type, callsign, imo, destination, draught, updated_at, position_updated_at, static_updated_at, source)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (
                        v.get("mmsi"),
                        v.get("name"),
                        v.get("latitude"),
                        v.get("longitude"),
                        v.get("speed"),
                        v.get("course"),
                        v.get("heading"),
                        v.get("vessel_type"),
                        v.get("callsign"),
                        v.get("imo"),
                        v.get("destination"),
                        v.get("draught"),
                        v.get("updated_at").isoformat() if v.get("updated_at") else None,
                        v.get("position_updated_at").isoformat() if v.get("position_updated_at") else None,
                        v.get("static_updated_at").isoformat() if v.get("static_updated_at") else None,
                        v.get("source"),
                    ))
                conn.commit()
        except Exception as e:
            # Re-add to dirty set on failure
            with self._lock:
                self._dirty_mmsis.update(mmsis_to_save)

    def start_periodic_cleanup(self) -> None:
        # Handled by background worker
        pass

    def stop_periodic_cleanup(self) -> None:
        self.stop_background_worker()

    def _get_or_create_vessel_unlocked(self, mmsi: int, source: str = "Kystverket AIS") -> dict[str, Any]:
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
                "source": source,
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
        source: Optional[str] = None,
    ) -> None:
        now = datetime.now(timezone.utc)
        with self._lock:
            v_source = source if source is not None else "Kystverket AIS"
            v = self._get_or_create_vessel_unlocked(mmsi, source=v_source)
            
            # If incoming live update, update source if provided, or clear cached tag from source if present
            if source is not None:
                v["source"] = source
            elif v.get("source") and "(Cached)" in v["source"]:
                v["source"] = "Kystverket AIS"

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
            self._dirty_mmsis.add(mmsi)

    def upsert_static(
        self,
        mmsi: int,
        name: Optional[str] = None,
        callsign: Optional[str] = None,
        imo: Optional[int] = None,
        vessel_type: Optional[int] = None,
        destination: Optional[str] = None,
        draught: Optional[float] = None,
        source: Optional[str] = None,
    ) -> None:
        now = datetime.now(timezone.utc)
        with self._lock:
            v_source = source if source is not None else "Kystverket AIS"
            v = self._get_or_create_vessel_unlocked(mmsi, source=v_source)

            if source is not None:
                v["source"] = source
            elif v.get("source") and "(Cached)" in v["source"]:
                v["source"] = "Kystverket AIS"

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
            self._dirty_mmsis.add(mmsi)

    def get_vessel(self, mmsi: int) -> Optional[dict[str, Any]]:
        with self._lock:
            now = datetime.now(timezone.utc).timestamp()
            self._cleanup_stale_unlocked(now)
            v = self._vessels.get(mmsi)
            if v:
                return dict(v)
            return None

    def get_all_vessels(self) -> list[dict[str, Any]]:
        with self._lock:
            now = datetime.now(timezone.utc).timestamp()
            self._cleanup_stale_unlocked(now)
            return [dict(v) for v in self._vessels.values()]

    def _cleanup_stale_unlocked(self, now: float) -> None:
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
            # Also remove from DB if present
            try:
                with self._get_connection() as conn:
                    conn.execute("DELETE FROM vessels WHERE mmsi = ?", (k,))
                    conn.commit()
            except Exception:
                pass


# Global storage instance
vessel_storage = VesselStorage()
