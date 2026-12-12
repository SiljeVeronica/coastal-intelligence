import logging
import socket
import threading
import time
from typing import Optional
from pyais.stream import TCPConnection
from backend.app.storage import vessel_storage

logger = logging.getLogger(__name__)

HOST = "153.44.253.27"
PORT = 5631
RETRY_DELAY = 5.0
SOCKET_TIMEOUT = 2.0


class AISIngestionService:
    def __init__(self):
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._connection: Optional[TCPConnection] = None
        self.is_connected = False

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run_loop, daemon=True)
        self._thread.start()
        logger.info("AIS Ingestion Service started.")

    def stop(self) -> None:
        self._stop_event.set()
        if self._connection:
            try:
                self._connection.close()
            except Exception:
                pass
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3.0)
        self.is_connected = False
        logger.info("AIS Ingestion Service stopped.")

    def _run_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                logger.info(f"Connecting to Kystverket AIS stream at {HOST}:{PORT}...")
                conn = TCPConnection(HOST, port=PORT)
                self._connection = conn
                
                # Set socket timeout so we can periodically check stop_event
                if hasattr(conn, "_fobj") and isinstance(conn._fobj, socket.socket):
                    conn._fobj.settimeout(SOCKET_TIMEOUT)

                self.is_connected = True
                logger.info("Connected to Kystverket AIS stream successfully.")

                for msg in conn:
                    if self._stop_event.is_set():
                        break
                    try:
                        decoded = msg.decode()
                        if decoded is None:
                            continue
                        self._process_message(decoded)
                    except socket.timeout:
                        continue
                    except Exception as e:
                        logger.debug(f"Error decoding AIS message: {e}")
                        continue

            except (socket.error, ConnectionRefusedError, OSError) as e:
                if self._stop_event.is_set():
                    break
                logger.warning(f"AIS connection error: {e}. Reconnecting in {RETRY_DELAY} seconds...")
            except Exception as e:
                if self._stop_event.is_set():
                    break
                logger.error(f"Unexpected error in AIS ingestion loop: {e}. Reconnecting in {RETRY_DELAY}s...")
            finally:
                self.is_connected = False
                if self._connection:
                    try:
                        self._connection.close()
                    except Exception:
                        pass
                    self._connection = None

            # Reconnection delay applies even if stream ended normally or errored
            for _ in range(int(RETRY_DELAY * 10)):
                if self._stop_event.is_set():
                    break
                time.sleep(0.1)

    def _process_message(self, decoded) -> None:
        data = decoded.asdict()
        mmsi = data.get("mmsi")
        if not mmsi:
            return

        msg_type = data.get("msg_type")

        # Position reports (Types 1, 2, 3, 18, 19)
        if msg_type in (1, 2, 3, 18, 19):
            lat = data.get("lat")
            lon = data.get("lon")
            speed = data.get("speed")
            course = data.get("course")
            heading = data.get("heading")

            # Validate latitude and longitude together
            valid_pos = (
                lat is not None
                and lon is not None
                and -90.0 <= lat <= 90.0
                and -180.0 <= lon <= 180.0
            )
            latitude = lat if valid_pos else None
            longitude = lon if valid_pos else None

            # Validate speed (< 102.3 is valid)
            valid_speed = speed is not None and 0.0 <= speed < 102.3
            v_speed = speed if valid_speed else None

            # Validate course (0 to <360)
            valid_course = course is not None and 0.0 <= course < 360.0
            v_course = course if valid_course else None

            # Validate heading (0 to 359)
            valid_heading = heading is not None and 0 <= heading <= 359
            v_heading = heading if valid_heading else None

            vessel_storage.upsert_position(
                mmsi=mmsi,
                latitude=latitude,
                longitude=longitude,
                speed=v_speed,
                course=v_course,
                heading=v_heading,
            )

        # Static and voyage-related messages (Type 5, Type 24)
        elif msg_type == 5:
            vessel_storage.upsert_static(
                mmsi=mmsi,
                name=data.get("shipname"),
                callsign=data.get("callsign"),
                imo=data.get("imo"),
                vessel_type=data.get("ship_type"),
                destination=data.get("destination"),
                draught=data.get("draught"),
            )
        elif msg_type == 24:
            name = data.get("shipname") or data.get("name")
            callsign = data.get("callsign")
            vessel_type = data.get("ship_type")
            if name or callsign or vessel_type is not None:
                vessel_storage.upsert_static(
                    mmsi=mmsi,
                    name=name,
                    callsign=callsign,
                    vessel_type=vessel_type,
                )


# Global ingestion service instance
ais_service = AISIngestionService()
