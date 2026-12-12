from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from backend.app.ais_service import ais_service
from backend.app.environmental_service import environmental_service
from backend.app.models import EnvironmentResponse, Vessel, VesselListResponse
from backend.app.storage import vessel_storage


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: start background AIS ingestion service
    ais_service.start()
    try:
        yield
    finally:
        # Shutdown: stop background AIS ingestion service
        ais_service.stop()


app = FastAPI(
    title="Coastal Intelligence API",
    description="Maritime data and geospatial intelligence",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "name": "Coastal Intelligence API",
        "version": "0.1.0",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "ais_connected": ais_service.is_connected,
    }


@app.get("/api/v1/vessels", response_model=VesselListResponse)
def get_vessels():
    raw_vessels = vessel_storage.get_all_vessels()
    validated_vessels = [Vessel(**v) for v in raw_vessels]
    return VesselListResponse(
        count=len(validated_vessels),
        vessels=validated_vessels,
        updated_at=datetime.now(timezone.utc),
    )


@app.get("/api/v1/vessels/{mmsi}", response_model=Vessel)
def get_vessel(mmsi: int):
    v = vessel_storage.get_vessel(mmsi)
    if not v:
        raise HTTPException(status_code=404, detail=f"Vessel with MMSI {mmsi} not found")
    return Vessel(**v)


@app.get("/api/v1/environment", response_model=EnvironmentResponse)
async def get_environment(
    lat: float = Query(..., description="Geographic latitude (-90 to 90)"),
    lon: float = Query(..., description="Geographic longitude (-180 to 180)"),
):
    if not (-90.0 <= lat <= 90.0) or not (-180.0 <= lon <= 180.0):
        raise HTTPException(
            status_code=400,
            detail="Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180.",
        )
    env_data = await environmental_service.get_environment(lat, lon)
    return EnvironmentResponse(**env_data)
