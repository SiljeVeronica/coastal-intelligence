from datetime import datetime, timedelta, timezone
import time
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.storage import vessel_storage


def test_app():
    print("Testing FastAPI endpoints and AIS ingestion...")
    
    with TestClient(app) as client:
        # Test root
        response = client.get("/")
        print("Root response:", response.status_code, response.json())
        assert response.status_code == 200

        # Test health
        response = client.get("/health")
        print("Health response:", response.status_code, response.json())
        assert response.status_code == 200

        # Bounded polling timeout for AIS ingestion
        print("Waiting up to 10 seconds for AIS ingestion to collect sample vessels...")
        start_time = time.time()
        vessels_count = 0
        while time.time() - start_time < 10.0:
            res = client.get("/api/v1/vessels")
            assert res.status_code == 200
            data = res.json()
            vessels_count = data.get("count", 0)
            if vessels_count > 0:
                break
            time.sleep(0.5)

        print(f"Collected vessels count: {vessels_count}")
        assert vessels_count > 0, "Expected at least one vessel to be collected from AIS stream"

        # Test GET /api/v1/vessels
        response = client.get("/api/v1/vessels")
        assert response.status_code == 200
        data = response.json()
        sample_vessel = data["vessels"][0]
        print("Sample vessel:", sample_vessel)
        mmsi = sample_vessel["mmsi"]
        
        # Test GET /api/v1/vessels/{mmsi}
        res_single = client.get(f"/api/v1/vessels/{mmsi}")
        assert res_single.status_code == 200
        print(f"Single vessel ({mmsi}) status:", res_single.status_code, res_single.json())

        # Test metadata merging and invalid values handling in storage directly
        test_mmsi = 999999999
        vessel_storage.upsert_static(test_mmsi, name="TEST SHIP", callsign="TEST", vessel_type=70)
        vessel_storage.upsert_position(test_mmsi, latitude=60.0, longitude=5.0, speed=10.0, course=180.0, heading=90)
        
        # Test invalid lat/lon (out of range or 91.0/181.0)
        vessel_storage.upsert_position(test_mmsi, latitude=91.0, longitude=181.0, speed=200.0, course=400.0, heading=600)
        
        v = vessel_storage.get_vessel(test_mmsi)
        assert v is not None
        assert v["name"] == "TEST SHIP"
        assert v["latitude"] == 60.0  # Invalid update ignored, previous valid kept
        assert v["longitude"] == 5.0
        assert v["speed"] == 10.0  # Invalid 200.0 ignored
        assert v["course"] == 180.0
        assert v["heading"] == 90

        # Test stale position expiration
        with vessel_storage._lock:
            vessel_storage._vessels[test_mmsi]["updated_at"] = datetime.now(timezone.utc) - timedelta(hours=3)
        
        stale_v = vessel_storage.get_vessel(test_mmsi)
        assert stale_v is None, "Stale vessel should have been removed"

        print("All backend tests and validation checks completed successfully.")


if __name__ == "__main__":
    test_app()
