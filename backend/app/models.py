from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class Vessel(BaseModel):
    mmsi: int
    name: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    speed: Optional[float] = Field(default=None, ge=0.0)
    course: Optional[float] = Field(default=None, ge=0.0, lt=360.0)
    heading: Optional[int] = Field(default=None, ge=0, le=359)
    vessel_type: Optional[int] = None
    callsign: Optional[str] = None
    imo: Optional[int] = None
    destination: Optional[str] = None
    draught: Optional[float] = None
    updated_at: Optional[datetime] = None
    position_updated_at: Optional[datetime] = None
    static_updated_at: Optional[datetime] = None
    source: str = "Kystverket AIS"


class VesselListResponse(BaseModel):
    count: int
    vessels: list[Vessel]
    updated_at: datetime
