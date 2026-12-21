
"""Tests for the EnhancedStrongSORT multi-room backend."""

import pytest

from datetime import timedelta

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app import config, models, services
from backend.app.database import Base


# ---------------------------------------------------------
# Test database
# ---------------------------------------------------------

@pytest.fixture
def db():
    """Create a fresh in-memory SQLite database for each test."""

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, record):
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)

    TestingSession = sessionmaker(
        bind=engine,
        autoflush=False,
        expire_on_commit=False,
    )

    session = TestingSession()

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


# ---------------------------------------------------------
# Test helpers
# ---------------------------------------------------------

def create_test_room(db, room_id="room-1", number="LAB-01"):
    return services.create_room(
        db,
        room_id,
        number,
        f"Computer Laboratory {number}",
    )


def create_test_camera(
    db,
    camera_id="camera-1",
    room_id="room-1",
):
    return services.create_camera(
        db,
        camera_id,
        room_id,
        f"Camera {camera_id}",
    )


def create_test_equipment(
    db,
    equipment_id="PC-001",
    room_id="room-1",
    zone_name="Row 1",
):
    """Create test equipment after ensuring its room and zone exist."""

    room = db.get(models.Room, room_id)

    if room is None:
        raise ValueError(
            f"Test room '{room_id}' must be created first."
        )

    zone = db.query(models.Zone).filter_by(
        room_id=room_id,
        name=zone_name,
    ).first()

    if zone is None:
        services.create_zone(
            db,
            room_id,
            zone_name,
        )

    return services.add_equipment(
        db,
        "Desktop Computer",
        equipment_id,
        room_id,
        zone_name,
        "Desk 1",
    )


# ---------------------------------------------------------
# Room tests
# ---------------------------------------------------------

def test_create_room(db):
    room = create_test_room(db)

    assert room.id == "room-1"
    assert room.number == "LAB-01"
    assert room.active is True


def test_duplicate_room_number_rejected(db):
    create_test_room(db)

    with pytest.raises(ValueError):
        services.create_room(
            db,
            "room-2",
            "LAB-01",
            "Another Laboratory",
        )


# ---------------------------------------------------------
# Zone tests
# ---------------------------------------------------------

def test_zones_are_specific_to_their_rooms(db):
    create_test_room(db, "room-1", "LAB-01")
    create_test_room(db, "room-2", "LAB-02")

    zone_one = services.create_zone(
        db,
        "room-1",
        "Row 1",
    )

    zone_two = services.create_zone(
        db,
        "room-2",
        "Row 1",
    )

    assert zone_one.room_id == "room-1"
    assert zone_two.room_id == "room-2"
    assert zone_one.id != zone_two.id


def test_duplicate_zone_in_same_room_rejected(db):
    create_test_room(db)

    services.create_zone(
        db,
        "room-1",
        "Row 1",
    )

    with pytest.raises(ValueError):
        services.create_zone(
            db,
            "room-1",
            "Row 1",
        )


# ---------------------------------------------------------
# Camera tests
# ---------------------------------------------------------

def test_multiple_cameras_can_belong_to_one_room(db):
    create_test_room(db)

    camera_one = create_test_camera(
        db,
        "camera-1",
    )

    camera_two = create_test_camera(
        db,
        "camera-2",
    )

    assert camera_one.room_id == "room-1"
    assert camera_two.room_id == "room-1"

    cameras = services.list_cameras(
        db,
        room_id="room-1",
    )

    assert len(cameras) == 2


def test_camera_registration_does_not_mark_camera_online(db):
    create_test_room(db)

    camera = create_test_camera(db)

    assert camera.last_seen_at is None
    assert camera.active is True


# ---------------------------------------------------------
# Equipment tests
# ---------------------------------------------------------

def test_equipment_requires_existing_room(db):
    with pytest.raises(ValueError):
        services.add_equipment(
            db,
            "Desktop Computer",
            "PC-001",
            "unknown-room",
        )


def test_equipment_zone_must_belong_to_assigned_room(db):
    create_test_room(db, "room-1", "LAB-01")
    create_test_room(db, "room-2", "LAB-02")

    services.create_zone(
        db,
        "room-1",
        "Row 1",
    )

    with pytest.raises(ValueError):
        services.add_equipment(
            db,
            "Desktop Computer",
            "PC-001",
            "room-2",
            "Row 1",
        )


def test_equipment_registration_and_duplicate_rejection(db):
    create_test_room(db)

    services.create_zone(
        db,
        "room-1",
        "Row 1",
    )

    equipment = create_test_equipment(db)

    assert equipment.id == "PC-001"
    assert equipment.room_id == "room-1"
    assert equipment.zone_name == "Row 1"

    with pytest.raises(ValueError):
        create_test_equipment(db)


# ---------------------------------------------------------
# CSV import tests
# ---------------------------------------------------------

def test_csv_import(db):
    create_test_room(db)

    services.create_zone(
        db,
        "room-1",
        "Row 1",
    )

    csv_content = (
        "Equipment,ID,Assigned room,Assigned zone,location detail\n"
        "Desktop Computer,PC-001,room-1,Row 1,Desk 1\n"
        "Monitor,MON-001,room-1,Row 1,Desk 2\n"
    )

    result = services.import_equipment(
        db,
        csv_content,
    )

    assert result["imported"] == 2
    assert result["skipped"] == 0

    equipment = services.list_equipment(db)

    assert len(equipment) == 2


def test_csv_import_skips_duplicate_equipment(db):
    create_test_room(db)

    create_test_equipment(db)

    csv_content = (
        "Equipment,ID,Assigned room,Assigned zone,location detail\n"
        "Desktop Computer,PC-001,room-1,Row 1,Desk 1\n"
    )

    result = services.import_equipment(
        db,
        csv_content,
    )

    assert result["imported"] == 0
    assert result["skipped"] == 1


# ---------------------------------------------------------
# Tracking tests
# ---------------------------------------------------------

def test_same_track_id_can_exist_on_different_cameras(db):
    create_test_room(db)

    camera_one = create_test_camera(
        db,
        "camera-1",
    )

    camera_two = create_test_camera(
        db,
        "camera-2",
    )

    services.process_detections(
        db,
        camera_one.id,
        [{"track_id": "1", "confidence": 0.90}],
    )

    services.process_detections(
        db,
        camera_two.id,
        [{"track_id": "1", "confidence": 0.85}],
    )

    tracks = services.list_unlinked_tracks(db)

    assert len(tracks) == 2

    camera_ids = {track.camera_id for track in tracks}

    assert camera_ids == {"camera-1", "camera-2"}


def test_detection_can_be_linked_to_equipment(db):
    create_test_room(db)
    create_test_camera(db)

    services.create_zone(
        db,
        "room-1",
        "Row 1",
    )

    create_test_equipment(db)

    services.process_detections(
        db,
        "camera-1",
        [
            {
                "track_id": "track-10",
                "confidence": 0.95,
                "zone": "Row 1",
            }
        ],
    )

    equipment = services.register_from_detection(
        db,
        "track-10",
        "camera-1",
        "PC-001",
    )

    assert equipment.id == "PC-001"

    remaining_tracks = services.list_unlinked_tracks(db)

    assert len(remaining_tracks) == 0


# ---------------------------------------------------------
# Missing-item tests
# ---------------------------------------------------------

def test_missing_check_creates_alert_after_timeout(db, monkeypatch):
    create_test_room(db)
    create_test_camera(db)

    equipment = create_test_equipment(db)

    equipment.status = "Present"
    equipment.last_seen = (
        models.utcnow() - timedelta(seconds=120)
    )

    db.commit()

    monkeypatch.setattr(
        config,
        "MISSING_SECONDS",
        60,
    )

    alerts = services.check_missing(
        db,
        now=models.utcnow(),
    )

    db.refresh(equipment)

    assert equipment.status == "Missing"
    assert len(alerts) == 1
    assert alerts[0].equipment_id == equipment.id


def test_never_detected_equipment_is_not_marked_missing(db, monkeypatch):
    create_test_room(db)

    equipment = create_test_equipment(db)

    equipment.status = "Idle"
    equipment.last_seen = None

    db.commit()

    monkeypatch.setattr(
        config,
        "MISSING_SECONDS",
        60,
    )

    alerts = services.check_missing(db)

    db.refresh(equipment)

    assert equipment.status == "Idle"
    assert len(alerts) == 0


# ---------------------------------------------------------
# History tests
# ---------------------------------------------------------

def test_equipment_registration_creates_history_event(db):
    create_test_room(db)

    create_test_equipment(db)

    events = services.list_events(
        db,
        equipment_id="PC-001",
    )

    assert len(events) == 1
    assert events[0].event == "Registered"
    assert events[0].room_id == "room-1"
