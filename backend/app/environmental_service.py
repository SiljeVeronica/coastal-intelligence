from datetime import datetime, timezone
import logging
import time
from typing import Any, Optional
import httpx

logger = logging.getLogger(__name__)

USER_AGENT = "CoastalIntelligence/1.0 (https://github.com/SiljeVeronica/coastal-intelligence)"
LOCATION_FORECAST_URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact"
OCEAN_FORECAST_URL = "https://api.met.no/weatherapi/oceanforecast/2.0/complete"

# Simple in-memory TTL cache to respect MET Norway caching guidelines and avoid redundant requests
_CACHE: dict[tuple[str, float, float], tuple[float, dict[str, Any]]] = {}
CACHE_TTL = 600.0  # 10 minutes


class EnvironmentalService:
    def __init__(self):
        self.headers = {"User-Agent": USER_AGENT}

    def _get_cached(self, key: tuple[str, float, float]) -> Optional[dict[str, Any]]:
        if key in _CACHE:
            timestamp, data = _CACHE[key]
            if time.time() - timestamp < CACHE_TTL:
                return data
            else:
                del _CACHE[key]
        return None

    def _set_cache(self, key: tuple[str, float, float], data: dict[str, Any]) -> None:
        _CACHE[key] = (time.time(), data)

    async def get_environment(self, lat: float, lon: float) -> dict[str, Any]:
        # Round coordinates to maximum 4 decimal places per MET Norway requirements
        r_lat = round(float(lat), 4)
        r_lon = round(float(lon), 4)

        cache_key = ("env", r_lat, r_lon)
        cached = self._get_cached(cache_key)
        if cached is not None:
            return cached

        result: dict[str, Any] = {
            "latitude": r_lat,
            "longitude": r_lon,
            "forecast_time": None,
            "air_temperature": None,
            "wind_speed": None,
            "wind_direction": None,
            "significant_wave_height": None,
            "wave_direction": None,
            "sea_temperature": None,
            "ocean_current_speed": None,
            "ocean_current_direction": None,
            "source": "MET Norway Locationforecast & Oceanforecast",
            "weather_available": False,
            "ocean_available": False,
        }

        async with httpx.AsyncClient(timeout=10.0, headers=self.headers) as client:
            # 1. Fetch Locationforecast (Weather)
            try:
                weather_resp = await client.get(
                    LOCATION_FORECAST_URL, params={"lat": r_lat, "lon": r_lon}
                )
                if weather_resp.status_code == 200:
                    weather_data = weather_resp.json()
                    timeseries = weather_data.get("properties", {}).get("timeseries", [])
                    if timeseries:
                        first_ts = timeseries[0]
                        time_str = first_ts.get("time")
                        if time_str:
                            try:
                                result["forecast_time"] = datetime.fromisoformat(
                                    time_str.replace("Z", "+00:00")
                                )
                            except Exception:
                                result["forecast_time"] = datetime.now(timezone.utc)

                        details = first_ts.get("data", {}).get("instant", {}).get("details", {})
                        result["air_temperature"] = details.get("air_temperature")
                        result["wind_speed"] = details.get("wind_speed")
                        result["wind_direction"] = details.get("wind_from_direction")
                        result["weather_available"] = True
                else:
                    logger.warning(
                        f"Locationforecast returned status {weather_resp.status_code} for ({r_lat}, {r_lon})"
                    )
            except Exception as e:
                logger.error(f"Error fetching Locationforecast: {e}")

            # 2. Fetch Oceanforecast (Marine conditions - may fail for land locations)
            try:
                ocean_resp = await client.get(
                    OCEAN_FORECAST_URL, params={"lat": r_lat, "lon": r_lon}
                )
                if ocean_resp.status_code == 200:
                    ocean_data = ocean_resp.json()
                    timeseries = ocean_data.get("properties", {}).get("timeseries", [])
                    if timeseries:
                        first_ts = timeseries[0]
                        details = first_ts.get("data", {}).get("instant", {}).get("details", {})
                        result["significant_wave_height"] = details.get("sea_surface_wave_height")
                        result["wave_direction"] = details.get("sea_surface_wave_from_direction")
                        result["sea_temperature"] = details.get("sea_water_temperature")
                        result["ocean_current_speed"] = details.get("sea_water_speed")
                        result["ocean_current_direction"] = details.get("sea_water_to_direction")
                        result["ocean_available"] = True
                else:
                    logger.info(
                        f"Oceanforecast returned status {ocean_resp.status_code} for ({r_lat}, {r_lon}) (likely land location)"
                    )
            except Exception as e:
                logger.info(f"Oceanforecast unavailable or error: {e}")

        # Cache result
        self._set_cache(cache_key, result)
        return result


# Global service instance
environmental_service = EnvironmentalService()
