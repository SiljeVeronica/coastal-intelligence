import time
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.environmental_service import environmental_service


def test_environment_endpoint():
    print("Testing Environmental Intelligence API (MET Norway integration)...")

    with TestClient(app) as client:
        # 1. Test coordinate validation errors (HTTP 400)
        res_invalid_lat = client.get("/api/v1/environment?lat=95.0&lon=5.0")
        print("Invalid lat response status:", res_invalid_lat.status_code)
        assert res_invalid_lat.status_code == 400

        res_invalid_lon = client.get("/api/v1/environment?lat=60.0&lon=200.0")
        print("Invalid lon response status:", res_invalid_lon.status_code)
        assert res_invalid_lon.status_code == 400

        # 2. Test successful offshore location near Norwegian coast (Bergen: 60.3913, 5.3221)
        print("Fetching forecast for offshore location (60.3913, 5.3221)...")
        start = time.time()
        response = client.get("/api/v1/environment?lat=60.3913&lon=5.3221")
        duration = time.time() - start
        print(f"Response status: {response.status_code} (took {duration:.2f}s)")
        assert response.status_code == 200

        data = response.json()
        print("Environmental response data:", data)
        
        assert "latitude" in data
        assert "longitude" in data
        assert data["weather_available"] is True
        assert data["air_temperature"] is not None
        assert data["wind_speed"] is not None

        # 3. Test caching (subsequent request should be very fast / cached)
        print("Testing cache hit...")
        start_cache = time.time()
        res_cached = client.get("/api/v1/environment?lat=60.3913&lon=5.3221")
        duration_cache = time.time() - start_cache
        print(f"Cached response status: {res_cached.status_code} (took {duration_cache:.4f}s)")
        assert res_cached.status_code == 200
        assert res_cached.json() == data

    print("Environmental intelligence integration tests completed successfully.")


if __name__ == "__main__":
    test_environment_endpoint()
