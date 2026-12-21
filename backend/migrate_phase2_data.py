
"""Safely migrate Phase 2 browser data into the SQLite database."""

from backend.app.database import SessionLocal, init_db
from backend.app import models


# ---------------------------------------------------------
# Original Phase 2 rooms
# ---------------------------------------------------------

ROOMS = [
    {
        "id": "ROOM-mxvs7fy5-rshgm",
        "number": "LAB-02",
        "name": "Computer Laboratory 2",
        "zones": [
            "Row 1", "Row 2", "Row 3",
            "Row 4", "Row 5", "Row 6",
        ],
        "active": True,
        "cameras": ["CAM-01", "CAM-02"],
    },
    {
        "id": "ROOM-mxvt1lqu-mfee4",
        "number": "CL-01",
        "name": "ComLab 1",
        "zones": ["Row 1", "Row 2", "Row 3"],
        "active": True,
        "cameras": ["CAM-03", "CAM-05"],
    },
    {
        "id": "ROOM-mxvt2g8j-qtu99",
        "number": "CL-02",
        "name": "Comlab 2",
        "zones": ["Row 1", "Row 2", "Row 3"],
        "active": True,
        "cameras": ["CAM-04", "CAM-06"],
    },
]


# ---------------------------------------------------------
# Original Phase 2 cameras
# ---------------------------------------------------------

CAMERAS = [
    {
        "id": "CAM-01",
        "room_id": "ROOM-mxvs7fy5-rshgm",
    },
    {
        "id": "CAM-02",
        "room_id": "ROOM-mxvs7fy5-rshgm",
    },
    {
        "id": "CAM-03",
        "room_id": "ROOM-mxvt1lqu-mfee4",
    },
    {
        "id": "CAM-05",
        "room_id": "ROOM-mxvt1lqu-mfee4",
    },
    {
        "id": "CAM-04",
        "room_id": "ROOM-mxvt2g8j-qtu99",
    },
    {
        "id": "CAM-06",
        "room_id": "ROOM-mxvt2g8j-qtu99",
    },
]


# ---------------------------------------------------------
# Original Phase 2 equipment
# ---------------------------------------------------------

EQUIPMENT = [
    {
        "name": "Monitor",
        "id": "PC-001",
        "room_id": "ROOM-mxvs7fy5-rshgm",
        "zone_name": "Row 2",
        "desk": "",
        "status": "Idle",
    },
    {
        "name": "Monitor",
        "id": "PC-002",
        "room_id": "ROOM-mxvt1lqu-mfee4",
        "zone_name": "Row 1",
        "desk": "Desk 2",
        "status": "Idle",
    },
    {
        "name": "Keyboard",
        "id": "PC-003",
        "room_id": "ROOM-mxvt2g8j-qtu99",
        "zone_name": "Row 1",
        "desk": "Desk 3",
        "status": "Idle",
    },
    {
        "name": "Desktop Computer",
        "id": "PC-004",
        "room_id": "ROOM-mxvs7fy5-rshgm",
        "zone_name": "Row 1",
        "desk": "Desk 4",
        "status": "Idle",
    },
    {
        "name": "Monitor",
        "id": "PC-005",
        "room_id": "ROOM-mxvt1lqu-mfee4",
        "zone_name": "Row 1",
        "desk": "Desk 5",
        "status": "Idle",
    },
    {
        "name": "Keyboard",
        "id": "PC-006",
        "room_id": "ROOM-mxvt2g8j-qtu99",
        "zone_name": "Row 1",
        "desk": "Desk 6",
        "status": "Idle",
    },
]


# ---------------------------------------------------------
# Migration
# ---------------------------------------------------------

def migrate():
    """Insert the original Phase 2 records into an empty database."""

    init_db()

    with SessionLocal.begin() as db:

        existing_counts = {
            "rooms": db.query(models.Room).count(),
            "zones": db.query(models.Zone).count(),
            "cameras": db.query(models.Camera).count(),
            "equipment": db.query(models.Equipment).count(),
        }

        if any(existing_counts.values()):
            raise RuntimeError(
                "Migration stopped because the database already "
                f"contains records: {existing_counts}. "
                "No records were migrated."
            )

        # Create rooms first.
        for room_data in ROOMS:
            db.add(
                models.Room(
                    id=room_data["id"],
                    number=room_data["number"],
                    name=room_data["name"],
                    active=room_data["active"],
                )
            )

        db.flush()

        # Create each room's own zones.
        for room_data in ROOMS:
            for zone_name in room_data["zones"]:
                db.add(
                    models.Zone(
                        room_id=room_data["id"],
                        name=zone_name,
                        active=True,
                    )
                )

        db.flush()

        # Create cameras and preserve their room assignments.
        for camera_data in CAMERAS:
            db.add(
                models.Camera(
                    id=camera_data["id"],
                    room_id=camera_data["room_id"],
                    name=camera_data["id"],
                    source="",
                    active=True,
                    last_seen_at=None,
                )
            )

        db.flush()

        # Create equipment and preserve its assignments.
        for equipment_data in EQUIPMENT:
            db.add(
                models.Equipment(
                    id=equipment_data["id"],
                    name=equipment_data["name"],
                    room_id=equipment_data["room_id"],
                    zone_name=equipment_data["zone_name"],
                    desk=equipment_data["desk"],
                    status=equipment_data["status"],
                    current_room_id=None,
                    current_zone="",
                    last_camera_id=None,
                    last_seen=None,
                )
            )

    print("\nPhase 2 data migration completed successfully.")

    with SessionLocal() as db:
        print("\nMigrated database records:")
        print(f"Rooms:     {db.query(models.Room).count()}")
        print(f"Zones:     {db.query(models.Zone).count()}")
        print(f"Cameras:   {db.query(models.Camera).count()}")
        print(f"Equipment: {db.query(models.Equipment).count()}")

    print("\nCamera statuses remain unconfigured.")
    print("No tracking history or alerts were fabricated.")


if __name__ == "__main__":
    migrate()
