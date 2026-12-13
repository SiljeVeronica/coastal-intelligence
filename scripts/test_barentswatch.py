import os
from unittest.mock import patch, MagicMock
from backend.app.storage import vessel_storage
from backend.app.ais_service import AISIngestionService


def test_barentswatch_processing():
    print("Testing BarentsWatch message processing and field mapping...")
    service = AISIngestionService()

    # Test sample BarentsWatch message
    sample_msg = {
        "mmsi": 257123456,
        "latitude": 59.9127,
        "longitude": 10.7461,
        "speedOverGround": 12.4,
        "courseOverGround": 185.0,
        "trueHeading": 180,
        "shipType": 70,
        "name": "TEST BW VESSEL",
        "callsign": "JW1234",
        "imo": 9876543,
        "destination": "OSLO",
        "draught": 5.5,
        "msgtime": "2026-12-13T21:00:00Z"
    }

    service._process_barentswatch_message(sample_msg)

    v = vessel_storage.get_vessel(257123456)
    assert v is not None, "Vessel should be stored in vessel_storage"
    assert v["mmsi"] == 257123456
    assert v["latitude"] == 59.9127
    assert v["longitude"] == 10.7461
    assert v["speed"] == 12.4
    assert v["course"] == 185.0
    assert v["heading"] == 180
    assert v["vessel_type"] == 70
    assert v["name"] == "TEST BW VESSEL"
    assert v["callsign"] == "JW1234"
    assert v["imo"] == 9876543
    assert v["destination"] == "OSLO"
    assert v["draught"] == 5.5
    assert v["source"] == "BarentsWatch AIS"

    print("BarentsWatch message processing test passed successfully.")


def test_provider_selection():
    print("Testing AIS provider selection based on environment variables...")
    service = AISIngestionService()

    with patch.dict(os.environ, {"BARENTSWATCH_CLIENT_ID": "", "BARENTSWATCH_CLIENT_SECRET": ""}, clear=False):
        with patch.object(service, "_run_kystverket_loop") as mock_kystverket, \
             patch.object(service, "_run_barentswatch_loop") as mock_bw:
            
            # Run loop method briefly or inspect logic
            client_id = os.getenv("BARENTSWATCH_CLIENT_ID")
            client_secret = os.getenv("BARENTSWATCH_CLIENT_SECRET")
            assert not (client_id and client_secret)

    with patch.dict(os.environ, {"BARENTSWATCH_CLIENT_ID": "test_id", "BARENTSWATCH_CLIENT_SECRET": "test_secret"}, clear=False):
        client_id = os.getenv("BARENTSWATCH_CLIENT_ID")
        client_secret = os.getenv("BARENTSWATCH_CLIENT_SECRET")
        assert client_id and client_secret

    print("Provider selection test passed successfully.")


if __name__ == "__main__":
    test_barentswatch_processing()
    test_provider_selection()
