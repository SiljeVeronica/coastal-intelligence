import json
import logging
import os
import socket
import threading
import time
from typing import Optional
import requests
from pyais.stream import TCPConnection
from backend.app.storage import vessel_storage

logger = logging.getLogger(__name__)

HOST = "153.44.253.27"
PORT = 5631
RETRY_DELAY = 5.0
SOCKET_TIMEOUT = 2.0

BARENTSWATCH_TOKEN_URL = "https://id.barentswatch.no/connect/token"
BARENTSWATCH_STREAM_URL = "https://live.ais.barentswatch.no/v1/combined?modelType=Simple&modelFormat=Json"


class AISIngestionService:
    def __init__(self):
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._connection = None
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
                if hasattr(self._connection, "close"):
                    self._connection.close()
                elif hasattr(self._connection, "__exit__"):
                    self._connection.__exit__(None, None, None)
            except Exception:
                pass
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3.0)
        self.is_connected = False
        logger.info("AIS Ingestion Service stopped.")

    def _run_loop(self) -> None:
        client_id = os.getenv("BARENTSWATCH_CLIENT_ID")
        client_secret = os.getenv("BARENTSWATCH_CLIENT_SECRET")

        if client_id and client_secret:
            logger.info("Configuring AIS Ingestion with BarentsWatch HTTPS stream...")
            self._run_barentswatch_loop(client_id, client_secret)
        else:
            logger.info("Configuring AIS Ingestion with Kystverket TCP stream...")
            self._run_kystverket_loop()

    def _get_barentswatch_token(self, client_id: str, client_secret: str) -> Optional[str]:
        try:
            response = requests.post(
                BARENTSWATCH_TOKEN_URL,
                data={
                    "grant_type": "client_credentials",
                    "scope": "ais",
                    "client_id": client_id,
                    "client_secret": client_secret,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                timeout=15.0,
            )
            if response.status_code == 200:
                data = response.json()
                return data.get("access_token")
            else:
                logger.warning(f"Failed to obtain BarentsWatch token: status {response.status_code}")
                return None
        except Exception as e:
            logger.warning(f"Error obtaining BarentsWatch token: {e}")
            return None

    def _run_barentswatch_loop(self, client_id: str, client_secret: str) -> None:
        token_refresh_interval = 45 * 60  # Refresh token every 45 minutes
        last_token_time = 0.0
        token: Optional[str] = None

        while not self._stop_event.is_set():
            try:
                current_time = time.time()
                if not token or (current_time - last_token_time) > token_refresh_interval:
                    token = self._get_barentswatch_token(client_id, client_secret)
                    if not token:
                        self.is_connected = False
                        logger.warning(f"Retrying BarentsWatch token acquisition in {RETRY_DELAY} seconds...")
                        for _ in range(int(RETRY_DELAY * 10)):
                            if self._stop_event.is_set():
                                break
                            time.sleep(0.1)
                        continue
                    last_token_time = time.time()

                headers = {
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/json",
                }

                logger.info("Connecting to BarentsWatch AIS HTTPS stream...")
                with requests.get(BARENTSWATCH_STREAM_URL, headers=headers, stream=True, timeout=(10.0, 45.0)) as response:
                    self._connection = response
                    if response.status_code == 401:
                        logger.warning("BarentsWatch token expired or unauthorized (401). Refreshing token...")
                        token = None
                        self.is_connected = False
                        continue
                    
                    response.raise_for_status()
                    self.is_connected = True
                    logger.info("Connected to BarentsWatch AIS stream successfully.")

                    for line in response.iter_lines():
                        if self._stop_event.is_set():
                            break
                        if not line:
                            continue
                        try:
                            msg_str = line.decode("utf-8", errors="replace")
                            msg_json = json.loads(msg_str)
                            self._process_barentswatch_message(msg_json)
                        except json.JSONDecodeError:
                            continue
                        except Exception as e:
                            logger.debug(f"Error processing BarentsWatch message: {e}")
                            continue

            except (requests.RequestException, socket.error, OSError) as e:
                if self._stop_event.is_set():
                    break
                logger.warning(f"BarentsWatch connection error: {e}. Reconnecting in {RETRY_DELAY} seconds...")
            except Exception as e:
                if self._stop_event.is_set():
                    break
                logger.error(f"Unexpected error in BarentsWatch ingestion loop: {e}. Reconnecting in {RETRY_DELAY}s...")
            finally:
                self.is_connected = False
                self._connection = None

            for _ in range(int(RETRY_DELAY * 10)):
                if self._stop_event.is_set():
                    break
                time.sleep(0.1)

    def _process_barentswatch_message(self, message_data) -> None:
        if isinstance(message_data, list):
            for item in message_data:
                if isinstance(item, dict):
                    self._process_barentswatch_vessel(item)
        elif isinstance(message_data, dict):
            self._process_barentswatch_vessel(message_data)

    def _process_barentswatch_vessel(self, item: dict) -> None:
        mmsi = item.get("mmsi") or item.get("MMSI")
        if not mmsi:
            return

        try:
            mmsi_int = int(mmsi)
        except (ValueError, TypeError):
            return

        lat = item.get("latitude") if item.get("latitude") is not None else item.get("lat")
        lon = item.get("longitude") if item.get("longitude") is not None else item.get("lon")
        speed = (
            item.get("speedOverGround")
            if item.get("speedOverGround") is not None
            else (item.get("sog") if item.get("sog") is not None else item.get("speed"))
        )
        course = (
            item.get("courseOverGround")
            if item.get("courseOverGround") is not None
            else (item.get("cog") if item.get("cog") is not None else item.get("course"))
        )
        heading = (
            item.get("trueHeading")
            if item.get("trueHeading") is not None
            else item.get("heading")
        )
        ship_type = (
            item.get("shipType")
            if item.get("shipType") is not None
            else (item.get("vesselType") if item.get("vesselType") is not None else item.get("ship_type"))
        )
        name = item.get("name") if item.get("name") is not None else item.get("shipName")
        callsign = item.get("callsign") or item.get("callSign")
        imo = item.get("imo") or item.get("IMO")
        destination = item.get("destination") or item.get("Destination")
        draught = item.get("draught") or item.get("Draught")

        # Position validation
        valid_pos = (
            lat is not None
            and lon is not None
            and -90.0 <= float(lat) <= 90.0
            and -180.0 <= float(lon) <= 180.0
        )
        latitude = float(lat) if valid_pos else None
        longitude = float(lon) if valid_pos else None

        valid_speed = speed is not None and float(speed) >= 0.0
        v_speed = float(speed) if valid_speed else None

        valid_course = course is not None and 0.0 <= float(course) < 360.0
        v_course = float(course) if valid_course else None

        valid_heading = heading is not None and 0 <= int(heading) <= 359
        v_heading = int(heading) if valid_heading else None

        vessel_storage.upsert_position(
            mmsi=mmsi_int,
            latitude=latitude,
            longitude=longitude,
            speed=v_speed,
            course=v_course,
            heading=v_heading,
            source="BarentsWatch AIS",
        )

        v_ship_type = int(ship_type) if ship_type is not None else None
        v_imo = int(imo) if imo is not None and int(imo) > 0 else None
        v_draught = float(draught) if draught is not None and float(draught) > 0 else None

        if name or v_ship_type is not None or callsign or v_imo is not None or destination or v_draught is not None:
            vessel_storage.upsert_static(
                mmsi=mmsi_int,
                name=str(name) if name else None,
                callsign=str(callsign) if callsign else None,
                imo=v_imo,
                vessel_type=v_ship_type,
                destination=str(destination) if destination else None,
                draught=v_draught,
                source="BarentsWatch AIS",
            )

    def _run_kystverket_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                logger.info(f"Connecting to Kystverket AIS stream at {HOST}:{PORT}...")
                conn = TCPConnection(HOST, port=PORT)
                self._connection = conn
                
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
                        self._process_kystverket_message(decoded)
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

            for _ in range(int(RETRY_DELAY * 10)):
                if self._stop_event.is_set():
                    break
                time.sleep(0.1)

    def _process_kystverket_message(self, decoded) -> None:
        data = decoded.asdict()
        mmsi = data.get("mmsi")
        if not mmsi:
            return

        msg_type = data.get("msg_type")

        if msg_type in (1, 2, 3, 18, 19):
            lat = data.get("lat")
            lon = data.get("lon")
            speed = data.get("speed")
            course = data.get("course")
            heading = data.get("heading")

            valid_pos = (
                lat is not None
                and lon is not None
                and -90.0 <= lat <= 90.0
                and -180.0 <= lon <= 180.0
            )
            latitude = lat if valid_pos else None
            longitude = lon if valid_pos else None

            valid_speed = speed is not None and 0.0 <= speed < 102.3
            v_speed = speed if valid_speed else None

            valid_course = course is not None and 0.0 <= course < 360.0
            v_course = course if valid_course else None

            valid_heading = heading is not None and 0 <= heading <= 359
            v_heading = heading if valid_heading else None

            vessel_storage.upsert_position(
                mmsi=mmsi,
                latitude=latitude,
                longitude=longitude,
                speed=v_speed,
                course=v_course,
                heading=v_heading,
                source="Kystverket AIS",
            )

        elif msg_type == 5:
            vessel_storage.upsert_static(
                mmsi=mmsi,
                name=data.get("shipname"),
                callsign=data.get("callsign"),
                imo=data.get("imo"),
                vessel_type=data.get("ship_type"),
                destination=data.get("destination"),
                draught=data.get("draught"),
                source="Kystverket AIS",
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
                    source="Kystverket AIS",
                )


ais_service = AISIngestionService()
