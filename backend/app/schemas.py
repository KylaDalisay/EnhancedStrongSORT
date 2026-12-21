
"""Pydantic schemas for API request validation and responses."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------
# Base schema
# ---------------------------------------------------------

class ORMModel(BaseModel):
    """Allow schemas to read SQLAlchemy model objects."""

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# Room schemas
# ---------------------------------------------------------

class RoomCreate(BaseModel):
    id: str = Field(min_length=1, max_length=40)
    number: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=100)


class RoomUpdate(BaseModel):
    number: Optional[str] = Field(default=None, min_length=1, max_length=40)
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)


class RoomResponse(ORMModel):
    id: str
    number: str
    name: str
    active: bool
    created_at: datetime


class RoomStatusUpdate(BaseModel):
    active: bool


# ---------------------------------------------------------
# Zone schemas
# ---------------------------------------------------------

class ZoneCreate(BaseModel):
    room_id: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=40)


class ZoneResponse(ORMModel):
    id: int
    room_id: str
    name: str
    active: bool


class ZoneStatusUpdate(BaseModel):
    active: bool


# ---------------------------------------------------------
# Camera schemas
# ---------------------------------------------------------

class CameraCreate(BaseModel):
    id: str = Field(min_length=1, max_length=40)
    room_id: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=100)
    source: str = Field(default="", max_length=255)


class CameraUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    room_id: Optional[str] = Field(default=None, min_length=1, max_length=40)
    source: Optional[str] = Field(default=None, max_length=255)


class CameraResponse(ORMModel):
    id: str
    room_id: str
    name: str
    source: str
    active: bool
    last_seen_at: Optional[datetime]
    created_at: datetime


class CameraStatusUpdate(BaseModel):
    active: bool


# ---------------------------------------------------------
# Equipment schemas
# ---------------------------------------------------------

class EquipmentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    id: str = Field(min_length=1, max_length=40)
    room_id: str = Field(min_length=1, max_length=40)
    zone_name: Optional[str] = Field(default=None, max_length=40)
    desk: str = Field(default="", max_length=60)
    status: str = Field(default="Not detected", max_length=20)


class EquipmentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    room_id: Optional[str] = Field(default=None, min_length=1, max_length=40)
    zone_name: Optional[str] = Field(default=None, max_length=40)
    desk: Optional[str] = Field(default=None, max_length=60)
    status: Optional[str] = Field(default=None, max_length=20)


class EquipmentResponse(ORMModel):
    id: str
    name: str
    room_id: str
    zone_name: Optional[str]
    desk: str
    status: str
    current_room_id: Optional[str]
    current_zone: str
    last_camera_id: Optional[str]
    last_seen: Optional[datetime]
    created_at: datetime


class EquipmentImportResponse(BaseModel):
    imported: int
    skipped: int
    errors: list[str]


# ---------------------------------------------------------
# Detection and tracking schemas
# ---------------------------------------------------------

class DetectionItem(BaseModel):
    track_id: str = Field(min_length=1, max_length=40)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    zone: Optional[str] = Field(default="", max_length=80)
    equipment_id: Optional[str] = Field(default=None, max_length=40)


class DetectionBatch(BaseModel):
    camera_id: str = Field(min_length=1, max_length=40)
    detections: list[DetectionItem]


class DetectionResult(BaseModel):
    camera_id: str
    room_id: str
    processed: int
    unlinked: int


class TrackRegistration(BaseModel):
    track_id: str = Field(min_length=1, max_length=40)
    camera_id: str = Field(min_length=1, max_length=40)
    equipment_id: str = Field(min_length=1, max_length=40)


class TrackIgnore(BaseModel):
    track_id: str = Field(min_length=1, max_length=40)
    camera_id: str = Field(min_length=1, max_length=40)


class UnlinkedTrackResponse(ORMModel):
    id: str
    camera_id: str
    room_id: str
    conf: float
    zone: str
    ignored: bool
    first_seen: datetime
    last_seen: datetime


# ---------------------------------------------------------
# Alert schemas
# ---------------------------------------------------------

class AlertCreate(BaseModel):
    equipment_id: str = Field(min_length=1, max_length=40)
    title: str = Field(min_length=1, max_length=100)
    detail: str = Field(default="", max_length=255)
    summary: str = Field(default="", max_length=255)
    status: str = Field(default="Open", max_length=20)
    room_id: Optional[str] = Field(default=None, max_length=40)
    camera_id: Optional[str] = Field(default=None, max_length=40)


class AlertResponse(ORMModel):
    id: int
    equipment_id: str
    room_id: Optional[str]
    camera_id: Optional[str]
    title: str
    detail: str
    summary: str
    status: str
    css: str
    verified: bool
    ref_time: Optional[datetime]
    created_at: datetime
    resolved_at: Optional[datetime]


# ---------------------------------------------------------
# Event schemas
# ---------------------------------------------------------

class EventResponse(ORMModel):
    id: int
    equipment_id: str
    room_id: Optional[str]
    camera_id: Optional[str]
    event: str
    detail: str
    created_at: datetime


# ---------------------------------------------------------
# General API responses
# ---------------------------------------------------------

class MessageResponse(BaseModel):
    message: str


class HealthResponse(BaseModel):
    status: str
    database: str
