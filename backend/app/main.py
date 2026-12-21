
"""Main FastAPI application for EnhancedStrongSORT."""

from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.encoders import jsonable_encoder
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from . import schemas, services
from .database import get_db, init_db


# ---------------------------------------------------------
# Application setup
# ---------------------------------------------------------

app = FastAPI(
    title="EnhancedStrongSORT API",
    description=(
        "Backend API for room management, camera management, "
        "equipment inventory, tracking events, and alerts."
    ),
    version="1.0.0",
)

FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend"


@app.on_event("startup")
def startup():
    """Create database tables when the application starts."""
    init_db()


# ---------------------------------------------------------
# Static frontend
# ---------------------------------------------------------

@app.get("/", include_in_schema=False)
def serve_frontend():
    index_file = FRONTEND_DIR / "index.html"

    if not index_file.exists():
        raise HTTPException(
            status_code=404,
            detail="Frontend index.html was not found.",
        )

    return FileResponse(index_file)


if (FRONTEND_DIR / "css").is_dir():
    app.mount(
        "/css",
        StaticFiles(directory=FRONTEND_DIR / "css"),
        name="css",
    )

if (FRONTEND_DIR / "js").is_dir():
    app.mount(
        "/js",
        StaticFiles(directory=FRONTEND_DIR / "js"),
        name="js",
    )

if (FRONTEND_DIR / "assets").is_dir():
    app.mount(
        "/assets",
        StaticFiles(directory=FRONTEND_DIR / "assets"),
        name="assets",
    )


# ---------------------------------------------------------
# Error handling helper
# ---------------------------------------------------------

def run_service(function, *args, **kwargs):
    """Convert expected service errors into readable API errors."""

    try:
        return function(*args, **kwargs)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc


# ---------------------------------------------------------
# Health check
# ---------------------------------------------------------

@app.get(
    "/api/health",
    response_model=schemas.HealthResponse,
    tags=["System"],
)
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))

        return {
            "status": "ok",
            "database": "connected",
        }

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed.",
        ) from exc


# ---------------------------------------------------------
# Dashboard state
# ---------------------------------------------------------

@app.get(
    "/api/state",
    tags=["System"],
)
def get_application_state(db: Session = Depends(get_db)):
    """Return database records as JSON-compatible objects."""

    state = services.build_state(db)

    return jsonable_encoder(state)


# ---------------------------------------------------------
# Rooms
# ---------------------------------------------------------

@app.get(
    "/api/rooms",
    response_model=list[schemas.RoomResponse],
    tags=["Rooms"],
)
def get_rooms(
    active_only: bool = False,
    db: Session = Depends(get_db),
):
    return services.list_rooms(db, active_only)


@app.post(
    "/api/rooms",
    response_model=schemas.RoomResponse,
    status_code=201,
    tags=["Rooms"],
)
def create_room(
    payload: schemas.RoomCreate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.create_room,
        db,
        payload.id,
        payload.number,
        payload.name,
    )


@app.patch(
    "/api/rooms/{room_id}",
    response_model=schemas.RoomResponse,
    tags=["Rooms"],
)
def update_room(
    room_id: str,
    payload: schemas.RoomUpdate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.update_room,
        db,
        room_id,
        payload.number,
        payload.name,
    )


@app.patch(
    "/api/rooms/{room_id}/status",
    response_model=schemas.RoomResponse,
    tags=["Rooms"],
)
def update_room_status(
    room_id: str,
    payload: schemas.RoomStatusUpdate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.set_room_active,
        db,
        room_id,
        payload.active,
    )


# ---------------------------------------------------------
# Zones
# ---------------------------------------------------------

@app.get(
    "/api/rooms/{room_id}/zones",
    response_model=list[schemas.ZoneResponse],
    tags=["Zones"],
)
def get_room_zones(
    room_id: str,
    active_only: bool = False,
    db: Session = Depends(get_db),
):
    return services.list_zones(
        db,
        room_id,
        active_only,
    )


@app.post(
    "/api/zones",
    response_model=schemas.ZoneResponse,
    status_code=201,
    tags=["Zones"],
)
def create_zone(
    payload: schemas.ZoneCreate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.create_zone,
        db,
        payload.room_id,
        payload.name,
    )


@app.patch(
    "/api/zones/{zone_id}/status",
    response_model=schemas.ZoneResponse,
    tags=["Zones"],
)
def update_zone_status(
    zone_id: int,
    payload: schemas.ZoneStatusUpdate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.set_zone_active,
        db,
        zone_id,
        payload.active,
    )


# ---------------------------------------------------------
# Cameras
# ---------------------------------------------------------

@app.get(
    "/api/cameras",
    response_model=list[schemas.CameraResponse],
    tags=["Cameras"],
)
def get_cameras(
    room_id: Optional[str] = None,
    active_only: bool = False,
    db: Session = Depends(get_db),
):
    return services.list_cameras(
        db,
        room_id,
        active_only,
    )


@app.post(
    "/api/cameras",
    response_model=schemas.CameraResponse,
    status_code=201,
    tags=["Cameras"],
)
def create_camera(
    payload: schemas.CameraCreate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.create_camera,
        db,
        payload.id,
        payload.room_id,
        payload.name,
        payload.source,
    )


@app.patch(
    "/api/cameras/{camera_id}",
    response_model=schemas.CameraResponse,
    tags=["Cameras"],
)
def update_camera(
    camera_id: str,
    payload: schemas.CameraUpdate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.update_camera,
        db,
        camera_id,
        payload.name,
        payload.room_id,
        payload.source,
    )


@app.patch(
    "/api/cameras/{camera_id}/status",
    response_model=schemas.CameraResponse,
    tags=["Cameras"],
)
def update_camera_status(
    camera_id: str,
    payload: schemas.CameraStatusUpdate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.set_camera_active,
        db,
        camera_id,
        payload.active,
    )


# ---------------------------------------------------------
# Equipment
# ---------------------------------------------------------

@app.get(
    "/api/equipment",
    response_model=list[schemas.EquipmentResponse],
    tags=["Equipment"],
)
def get_equipment(
    room_id: Optional[str] = None,
    zone_name: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    return services.list_equipment(
        db,
        room_id,
        zone_name,
        status,
    )


@app.post(
    "/api/equipment",
    response_model=schemas.EquipmentResponse,
    status_code=201,
    tags=["Equipment"],
)
def create_equipment(
    payload: schemas.EquipmentCreate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.add_equipment,
        db,
        payload.name,
        payload.id,
        payload.room_id,
        payload.zone_name,
        payload.desk,
        payload.status,
    )


@app.patch(
    "/api/equipment/{equipment_id}",
    response_model=schemas.EquipmentResponse,
    tags=["Equipment"],
)
def update_equipment(
    equipment_id: str,
    payload: schemas.EquipmentUpdate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.update_equipment,
        db,
        equipment_id,
        payload.name,
        payload.room_id,
        payload.zone_name,
        payload.desk,
        payload.status,
    )


@app.post(
    "/api/equipment/import",
    response_model=schemas.EquipmentImportResponse,
    tags=["Equipment"],
)
async def import_equipment(
    request: Request,
    db: Session = Depends(get_db),
):
    csv_content = (await request.body()).decode(
        "utf-8-sig",
        errors="replace",
    )

    return run_service(
        services.import_equipment,
        db,
        csv_content,
    )


# ---------------------------------------------------------
# Detection and tracking
# ---------------------------------------------------------

@app.post(
    "/api/detections",
    response_model=schemas.DetectionResult,
    tags=["Tracking"],
)
def receive_detections(
    payload: schemas.DetectionBatch,
    db: Session = Depends(get_db),
):
    detections = [
        item.model_dump()
        for item in payload.detections
    ]

    return run_service(
        services.process_detections,
        db,
        payload.camera_id,
        detections,
    )


@app.get(
    "/api/tracks/unlinked",
    response_model=list[schemas.UnlinkedTrackResponse],
    tags=["Tracking"],
)
def get_unlinked_tracks(
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    return services.list_unlinked_tracks(
        db,
        room_id,
        camera_id,
    )


@app.post(
    "/api/tracks/register",
    response_model=schemas.EquipmentResponse,
    tags=["Tracking"],
)
def register_track(
    payload: schemas.TrackRegistration,
    db: Session = Depends(get_db),
):
    return run_service(
        services.register_from_detection,
        db,
        payload.track_id,
        payload.camera_id,
        payload.equipment_id,
    )


@app.post(
    "/api/tracks/ignore",
    response_model=schemas.UnlinkedTrackResponse,
    tags=["Tracking"],
)
def ignore_detection(
    payload: schemas.TrackIgnore,
    db: Session = Depends(get_db),
):
    return run_service(
        services.ignore_track,
        db,
        payload.track_id,
        payload.camera_id,
    )


# ---------------------------------------------------------
# Alerts
# ---------------------------------------------------------

@app.get(
    "/api/alerts",
    response_model=list[schemas.AlertResponse],
    tags=["Alerts"],
)
def get_alerts(
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    return services.list_alerts(
        db,
        room_id,
        camera_id,
        status,
    )


@app.post(
    "/api/alerts",
    response_model=schemas.AlertResponse,
    status_code=201,
    tags=["Alerts"],
)
def create_alert(
    payload: schemas.AlertCreate,
    db: Session = Depends(get_db),
):
    return run_service(
        services.create_alert,
        db,
        payload.equipment_id,
        payload.title,
        payload.detail,
        payload.summary,
        payload.status,
        payload.room_id,
        payload.camera_id,
    )


@app.post(
    "/api/alerts/{alert_id}/verify",
    response_model=schemas.AlertResponse,
    tags=["Alerts"],
)
def verify_alert(
    alert_id: int,
    db: Session = Depends(get_db),
):
    return run_service(
        services.verify_alert,
        db,
        alert_id,
    )


@app.post(
    "/api/alerts/{alert_id}/resolve",
    response_model=schemas.AlertResponse,
    tags=["Alerts"],
)
def resolve_alert(
    alert_id: int,
    db: Session = Depends(get_db),
):
    return run_service(
        services.resolve_alert,
        db,
        alert_id,
    )


# ---------------------------------------------------------
# History
# ---------------------------------------------------------

@app.get(
    "/api/history",
    response_model=list[schemas.EventResponse],
    tags=["History"],
)
def get_history(
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
    equipment_id: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    return services.list_events(
        db,
        room_id,
        camera_id,
        equipment_id,
        limit,
    )


# ---------------------------------------------------------
# Missing-item check
# ---------------------------------------------------------

@app.post(
    "/api/monitoring/check-missing",
    tags=["Monitoring"],
)
def run_missing_check(db: Session = Depends(get_db)):
    alerts = run_service(
        services.check_missing,
        db,
    )

    return {
        "created_alerts": len(alerts),
        "message": "Missing-item check completed.",
    }
