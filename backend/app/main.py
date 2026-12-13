import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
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

# Configure CORS
allowed_origins = os.getenv(
    "ALLOWED_ORIGINS", 
    "http://localhost:3000,http://127.0.0.1:3000"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(GZipMiddleware, minimum_size=1000)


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
def get_vessels(
    min_lat: Optional[float] = Query(None, description="Minimum latitude"),
    max_lat: Optional[float] = Query(None, description="Maximum latitude"),
    min_lon: Optional[float] = Query(None, description="Minimum longitude"),
    max_lon: Optional[float] = Query(None, description="Maximum longitude"),
):
    raw_vessels = vessel_storage.get_all_vessels()
    has_bbox = min_lat is not None and max_lat is not None and min_lon is not None and max_lon is not None

    validated_vessels = []
    for v in raw_vessels:
        lat = v.get("latitude")
        lon = v.get("longitude")
        if has_bbox and lat is not None and lon is not None:
            if not (min_lat <= lat <= max_lat and min_lon <= lon <= max_lon):
                continue
        validated_vessels.append(Vessel(**v))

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
