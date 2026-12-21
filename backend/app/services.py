
"""Business logic for rooms, cameras, inventory, tracking events, and alerts."""

import csv
import io
from datetime import timedelta
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import config, models


# ---------------------------------------------------------
# General helpers
# ---------------------------------------------------------

def record_event(
    db: Session,
    equipment_id: str,
    event: str,
    detail: str = "",
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
):
    """Record an inventory or tracking event."""

    record = models.Event(
        equipment_id=equipment_id,
        room_id=room_id,
        camera_id=camera_id,
        event=event,
        detail=detail,
    )

    db.add(record)
    return record


def get_room(db: Session, room_id: str):
    return db.get(models.Room, room_id)


def get_camera(db: Session, camera_id: str):
    return db.get(models.Camera, camera_id)


def validate_room(db: Session, room_id: str):
    room = get_room(db, room_id)

    if room is None:
        raise ValueError("The selected room does not exist.")

    if not room.active:
        raise ValueError("The selected room is inactive.")

    return room


def validate_zone(
    db: Session,
    room_id: str,
    zone_name: Optional[str],
):
    """Validate a zone within its assigned room."""

    if not zone_name:
        return None

    zone = db.scalar(
        select(models.Zone).where(
            models.Zone.room_id == room_id,
            models.Zone.name == zone_name,
            models.Zone.active.is_(True),
        )
    )

    if zone is None:
        raise ValueError(
            "The selected zone does not exist or is inactive in this room."
        )

    return zone


def validate_camera(db: Session, camera_id: str):
    camera = get_camera(db, camera_id)

    if camera is None:
        raise ValueError("The selected camera does not exist.")

    if not camera.active:
        raise ValueError("The selected camera is inactive.")

    validate_room(db, camera.room_id)

    return camera


# ---------------------------------------------------------
# Room management
# ---------------------------------------------------------

def create_room(
    db: Session,
    room_id: str,
    number: str,
    name: str,
):
    """Create a room."""

    if not room_id or not number or not name:
        raise ValueError("Room ID, room number, and room name are required.")

    existing = db.scalar(
        select(models.Room).where(
            models.Room.number == number
        )
    )

    if existing:
        raise ValueError("A room with this room number already exists.")

    if db.get(models.Room, room_id):
        raise ValueError("A room with this ID already exists.")

    room = models.Room(
        id=room_id,
        number=number,
        name=name,
        active=True,
    )

    db.add(room)
    db.commit()
    db.refresh(room)

    return room


def update_room(
    db: Session,
    room_id: str,
    number: Optional[str] = None,
    name: Optional[str] = None,
):
    room = get_room(db, room_id)

    if room is None:
        raise ValueError("Room not found.")

    if number:
        duplicate = db.scalar(
            select(models.Room).where(
                models.Room.number == number,
                models.Room.id != room_id,
            )
        )

        if duplicate:
            raise ValueError("Another room already uses this room number.")

        room.number = number

    if name:
        room.name = name

    db.commit()
    db.refresh(room)

    return room


def set_room_active(
    db: Session,
    room_id: str,
    active: bool,
):
    room = get_room(db, room_id)

    if room is None:
        raise ValueError("Room not found.")

    room.active = active
    db.commit()
    db.refresh(room)

    return room


def list_rooms(
    db: Session,
    active_only: bool = False,
):
    statement = select(models.Room).order_by(models.Room.number)

    if active_only:
        statement = statement.where(models.Room.active.is_(True))

    return list(db.scalars(statement).all())


# ---------------------------------------------------------
# Zone management
# ---------------------------------------------------------

def create_zone(
    db: Session,
    room_id: str,
    name: str,
):
    """Create a zone belonging to one specific room."""

    if not name:
        raise ValueError("Zone name is required.")

    validate_room(db, room_id)

    existing = db.scalar(
        select(models.Zone).where(
            models.Zone.room_id == room_id,
            models.Zone.name == name,
        )
    )

    if existing:
        raise ValueError("This zone already exists in the selected room.")

    zone = models.Zone(
        room_id=room_id,
        name=name,
        active=True,
    )

    db.add(zone)
    db.commit()
    db.refresh(zone)

    return zone


def list_zones(
    db: Session,
    room_id: str,
    active_only: bool = False,
):
    statement = (
        select(models.Zone)
        .where(models.Zone.room_id == room_id)
        .order_by(models.Zone.name)
    )

    if active_only:
        statement = statement.where(models.Zone.active.is_(True))

    return list(db.scalars(statement).all())


def set_zone_active(
    db: Session,
    zone_id: int,
    active: bool,
):
    zone = db.get(models.Zone, zone_id)

    if zone is None:
        raise ValueError("Zone not found.")

    zone.active = active
    db.commit()
    db.refresh(zone)

    return zone


# ---------------------------------------------------------
# Camera management
# ---------------------------------------------------------

def create_camera(
    db: Session,
    camera_id: str,
    room_id: str,
    name: str,
    source: str = "",
):
    """Register a camera in a room.

    Registration does not mean the camera is connected.
    """

    if not camera_id or not name:
        raise ValueError("Camera ID and camera name are required.")

    validate_room(db, room_id)

    if db.get(models.Camera, camera_id):
        raise ValueError("This camera ID is already registered.")

    camera = models.Camera(
        id=camera_id,
        room_id=room_id,
        name=name,
        source=source or "",
        active=True,
        last_seen_at=None,
    )

    db.add(camera)
    db.commit()
    db.refresh(camera)

    return camera


def update_camera(
    db: Session,
    camera_id: str,
    name: Optional[str] = None,
    room_id: Optional[str] = None,
    source: Optional[str] = None,
):
    camera = get_camera(db, camera_id)

    if camera is None:
        raise ValueError("Camera not found.")

    if room_id is not None:
        validate_room(db, room_id)
        camera.room_id = room_id

    if name is not None:
        camera.name = name

    if source is not None:
        camera.source = source

    db.commit()
    db.refresh(camera)

    return camera


def set_camera_active(
    db: Session,
    camera_id: str,
    active: bool,
):
    camera = get_camera(db, camera_id)

    if camera is None:
        raise ValueError("Camera not found.")

    camera.active = active
    db.commit()
    db.refresh(camera)

    return camera


def list_cameras(
    db: Session,
    room_id: Optional[str] = None,
    active_only: bool = False,
):
    statement = select(models.Camera).order_by(models.Camera.name)

    if room_id:
        statement = statement.where(
            models.Camera.room_id == room_id
        )

    if active_only:
        statement = statement.where(
            models.Camera.active.is_(True)
        )

    return list(db.scalars(statement).all())


# ---------------------------------------------------------
# Equipment management
# ---------------------------------------------------------

def add_equipment(
    db: Session,
    name: str,
    equipment_id: str,
    room_id: str,
    zone_name: Optional[str] = None,
    desk: str = "",
    status: str = "Not detected",
):
    """Register a permanent inventory record.

    Assigned location is stored separately from detected location.
    Registration alone does not confirm that a camera has seen the item.
    """

    if not name or not equipment_id:
        raise ValueError("Equipment name and ID are required.")

    validate_room(db, room_id)
    validate_zone(db, room_id, zone_name)

    if db.get(models.Equipment, equipment_id):
        raise ValueError("An equipment record with this ID already exists.")

    equipment = models.Equipment(
        id=equipment_id,
        name=name,
        room_id=room_id,
        zone_name=zone_name,
        desk=desk or "",
        status=status,
        current_room_id=None,
        current_zone="",
        last_camera_id=None,
        last_seen=None,
    )

    db.add(equipment)

    record_event(
        db,
        equipment_id,
        "Registered",
        f"Equipment registered with assigned room {room_id}. "
        "No camera detection has been confirmed yet.",
        room_id=room_id,
    )

    db.commit()
    db.refresh(equipment)

    return equipment


def update_equipment(
    db: Session,
    equipment_id: str,
    name: Optional[str] = None,
    room_id: Optional[str] = None,
    zone_name: Optional[str] = None,
    desk: Optional[str] = None,
    status: Optional[str] = None,
):
    equipment = db.get(models.Equipment, equipment_id)

    if equipment is None:
        raise ValueError("Equipment not found.")

    new_room_id = room_id or equipment.room_id

    if room_id is not None:
        validate_room(db, new_room_id)

    if zone_name is not None or room_id is not None:
        new_zone_name = zone_name

        if room_id is not None and zone_name is None:
            new_zone_name = None

        validate_zone(db, new_room_id, new_zone_name)

        equipment.room_id = new_room_id
        equipment.zone_name = new_zone_name

    if name is not None:
        equipment.name = name

    if desk is not None:
        equipment.desk = desk

    if status is not None:
        equipment.status = status

    db.commit()
    db.refresh(equipment)

    return equipment


def list_equipment(
    db: Session,
    room_id: Optional[str] = None,
    zone_name: Optional[str] = None,
    status: Optional[str] = None,
):
    statement = select(models.Equipment).order_by(models.Equipment.name)

    if room_id:
        statement = statement.where(
            models.Equipment.room_id == room_id
        )

    if zone_name:
        statement = statement.where(
            models.Equipment.zone_name == zone_name
        )

    if status:
        statement = statement.where(
            models.Equipment.status == status
        )

    return list(db.scalars(statement).all())


def import_equipment(
    db: Session,
    csv_content: str,
):
    """Import equipment from CSV.

    Expected columns:
    Equipment, ID, Assigned room, Assigned zone, location detail

    The assigned room column may contain either a room ID or room number.
    """

    reader = csv.DictReader(io.StringIO(csv_content))

    required_columns = {
        "Equipment",
        "ID",
        "Assigned room",
    }

    if not reader.fieldnames or not required_columns.issubset(
        set(reader.fieldnames)
    ):
        raise ValueError(
            "CSV must include Equipment, ID, and Assigned room columns."
        )

    imported = 0
    skipped = 0
    errors = []

    for row_number, row in enumerate(reader, start=2):
        try:
            name = (row.get("Equipment") or "").strip()
            equipment_id = (row.get("ID") or "").strip()
            assigned_room = (row.get("Assigned room") or "").strip()
            zone_name = (row.get("Assigned zone") or "").strip() or None
            desk = (row.get("location detail") or "").strip()

            if not name or not equipment_id or not assigned_room:
                skipped += 1
                errors.append(
                    f"Row {row_number}: missing required information."
                )
                continue

            room = db.get(models.Room, assigned_room)

            if room is None:
                room = db.scalar(
                    select(models.Room).where(
                        models.Room.number == assigned_room
                    )
                )

            if room is None:
                skipped += 1
                errors.append(
                    f"Row {row_number}: assigned room was not found."
                )
                continue

            add_equipment(
                db=db,
                name=name,
                equipment_id=equipment_id,
                room_id=room.id,
                zone_name=zone_name,
                desk=desk,
            )

            imported += 1

        except ValueError as exc:
            db.rollback()
            skipped += 1
            errors.append(f"Row {row_number}: {exc}")

    return {
        "imported": imported,
        "skipped": skipped,
        "errors": errors,
    }


# ---------------------------------------------------------
# Detection registration and track handling
# ---------------------------------------------------------

def register_from_detection(
    db: Session,
    track_id: str,
    camera_id: str,
    equipment_id: str,
):
    """Link a camera-specific tracker ID to permanent equipment."""

    camera = validate_camera(db, camera_id)

    equipment = db.get(models.Equipment, equipment_id)

    if equipment is None:
        raise ValueError("Equipment record not found.")

    track = db.get(
        models.UnlinkedTrack,
        (track_id, camera_id),
    )

    if track is None:
        raise ValueError("Unlinked detection not found.")

    if track.room_id != camera.room_id:
        raise ValueError("The detection room does not match its camera.")

    now = models.utcnow()

    equipment.current_room_id = camera.room_id
    equipment.current_zone = track.zone or ""
    equipment.last_camera_id = camera.id
    equipment.last_seen = now
    equipment.status = "Present"

    record_event(
        db,
        equipment.id,
        "Track linked",
        f"Camera track {track_id} linked to equipment {equipment.id}.",
        room_id=camera.room_id,
        camera_id=camera.id,
    )

    db.delete(track)
    db.commit()
    db.refresh(equipment)

    return equipment


def ignore_track(
    db: Session,
    track_id: str,
    camera_id: str,
):
    track = db.get(
        models.UnlinkedTrack,
        (track_id, camera_id),
    )

    if track is None:
        raise ValueError("Unlinked detection not found.")

    track.ignored = True

    db.commit()
    db.refresh(track)

    return track


def process_detections(
    db: Session,
    camera_id: str,
    detections: list[dict],
):
    """Process detections received from a camera.

    Expected detection fields:
      track_id: camera-specific tracker ID
      confidence: optional confidence score
      zone: optional zone name
      equipment_id: optional already-linked equipment ID

    This function processes data supplied by a tracking engine.
    It does not connect to a camera or perform object detection itself.
    """

    camera = validate_camera(db, camera_id)
    processed = 0
    unlinked = 0

    for detection in detections:
        track_id = str(detection.get("track_id", "")).strip()

        if not track_id:
            continue

        confidence = float(detection.get("confidence", 0.0))
        zone_name = detection.get("zone") or ""

        if zone_name:
            validate_zone(db, camera.room_id, zone_name)

        equipment_id = detection.get("equipment_id")

        if equipment_id:
            equipment = db.get(models.Equipment, equipment_id)

            if equipment is None:
                raise ValueError(
                    f"Equipment {equipment_id} does not exist."
                )

            equipment.current_room_id = camera.room_id
            equipment.current_zone = zone_name
            equipment.last_camera_id = camera.id
            equipment.last_seen = models.utcnow()

            if equipment.status in ("Missing", "Not detected"):
                equipment.status = "Present"

                record_event(
                    db,
                    equipment.id,
                    "Returned",
                    "Equipment detected again.",
                    room_id=camera.room_id,
                    camera_id=camera.id,
                )

            else:
                equipment.status = "Present"

                record_event(
                    db,
                    equipment.id,
                    "Detected",
                    f"Equipment detected by track {track_id}.",
                    room_id=camera.room_id,
                    camera_id=camera.id,
                )

            processed += 1

        else:
            track = db.get(
                models.UnlinkedTrack,
                (track_id, camera.id),
            )

            if track is None:
                track = models.UnlinkedTrack(
                    id=track_id,
                    camera_id=camera.id,
                    room_id=camera.room_id,
                    conf=confidence,
                    zone=zone_name,
                )

                db.add(track)

            else:
                track.conf = confidence
                track.zone = zone_name
                track.last_seen = models.utcnow()

            unlinked += 1

    camera.last_seen_at = models.utcnow()

    db.commit()

    return {
        "camera_id": camera.id,
        "room_id": camera.room_id,
        "processed": processed,
        "unlinked": unlinked,
    }


# ---------------------------------------------------------
# Alert management
# ---------------------------------------------------------

def create_alert(
    db: Session,
    equipment_id: str,
    title: str,
    detail: str,
    summary: str = "",
    status: str = "Open",
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
):
    equipment = db.get(models.Equipment, equipment_id)

    if equipment is None:
        raise ValueError("Cannot create an alert for unknown equipment.")

    alert = models.Alert(
        equipment_id=equipment_id,
        room_id=room_id or equipment.current_room_id or equipment.room_id,
        camera_id=camera_id or equipment.last_camera_id,
        title=title,
        detail=detail,
        summary=summary,
        status=status,
    )

    db.add(alert)
    db.commit()
    db.refresh(alert)

    return alert


def verify_alert(
    db: Session,
    alert_id: int,
):
    alert = db.get(models.Alert, alert_id)

    if alert is None:
        raise ValueError("Alert not found.")

    alert.verified = True

    db.commit()
    db.refresh(alert)

    return alert


def resolve_alert(
    db: Session,
    alert_id: int,
):
    alert = db.get(models.Alert, alert_id)

    if alert is None:
        raise ValueError("Alert not found.")

    alert.status = "Resolved"
    alert.resolved_at = models.utcnow()

    db.commit()
    db.refresh(alert)

    return alert


def list_alerts(
    db: Session,
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
    status: Optional[str] = None,
):
    statement = select(models.Alert).order_by(
        models.Alert.created_at.desc()
    )

    if room_id:
        statement = statement.where(
            models.Alert.room_id == room_id
        )

    if camera_id:
        statement = statement.where(
            models.Alert.camera_id == camera_id
        )

    if status:
        statement = statement.where(
            models.Alert.status == status
        )

    return list(db.scalars(statement).all())


# ---------------------------------------------------------
# Missing-item monitoring
# ---------------------------------------------------------

def check_missing(
    db: Session,
    now=None,
):
    """Mark previously detected equipment as Missing after a timeout.

    Equipment that has never been detected is not automatically
    marked Missing.
    """

    now = now or models.utcnow()
    threshold = now - timedelta(seconds=config.MISSING_SECONDS)

    equipment_items = db.scalars(
        select(models.Equipment).where(
            models.Equipment.last_seen.is_not(None),
            models.Equipment.last_seen < threshold,
            models.Equipment.status == "Present",
        )
    ).all()

    created_alerts = []

    for equipment in equipment_items:
        equipment.status = "Missing"

        alert = models.Alert(
            equipment_id=equipment.id,
            room_id=equipment.current_room_id or equipment.room_id,
            camera_id=equipment.last_camera_id,
            title="Equipment not detected",
            detail=(
                f"{equipment.name} ({equipment.id}) "
                "has not been detected within the configured time."
            ),
            summary="Check the equipment's last known location.",
            status="Open",
            ref_time=equipment.last_seen,
        )

        db.add(alert)
        created_alerts.append(alert)

        record_event(
            db,
            equipment.id,
            "Missing",
            "Equipment exceeded the missing detection timeout.",
            room_id=equipment.current_room_id or equipment.room_id,
            camera_id=equipment.last_camera_id,
        )

    db.commit()

    return created_alerts


# ---------------------------------------------------------
# History and dashboard data
# ---------------------------------------------------------

def list_events(
    db: Session,
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
    equipment_id: Optional[str] = None,
    limit: int = 100,
):
    statement = select(models.Event).order_by(
        models.Event.created_at.desc()
    )

    if room_id:
        statement = statement.where(
            models.Event.room_id == room_id
        )

    if camera_id:
        statement = statement.where(
            models.Event.camera_id == camera_id
        )

    if equipment_id:
        statement = statement.where(
            models.Event.equipment_id == equipment_id
        )

    return list(
        db.scalars(statement.limit(limit)).all()
    )


def list_unlinked_tracks(
    db: Session,
    room_id: Optional[str] = None,
    camera_id: Optional[str] = None,
):
    statement = select(models.UnlinkedTrack).where(
        models.UnlinkedTrack.ignored.is_(False)
    )

    if room_id:
        statement = statement.where(
            models.UnlinkedTrack.room_id == room_id
        )

    if camera_id:
        statement = statement.where(
            models.UnlinkedTrack.camera_id == camera_id
        )

    return list(
        db.scalars(statement.order_by(
            models.UnlinkedTrack.first_seen.desc()
        )).all()
    )


def build_state(
    db: Session,
):
    """Return the main database records for dashboard/API use."""

    return {
        "rooms": list_rooms(db),
        "zones": list(
            db.scalars(
                select(models.Zone).order_by(
                    models.Zone.room_id,
                    models.Zone.name,
                )
            ).all()
        ),
        "cameras": list_cameras(db),
        "equipment": list_equipment(db),
        "alerts": list_alerts(db),
        "events": list_events(db),
        "unlinked_tracks": list_unlinked_tracks(db),
    }
