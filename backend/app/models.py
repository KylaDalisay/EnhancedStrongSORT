"""Database models for EnhancedStrongSORT."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


def utcnow() -> datetime:
    """Return the current UTC time without timezone information."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    number: Mapped[str] = mapped_column(
        String(40),
        unique=True,
        nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utcnow
    )


class Zone(Base):
    __tablename__ = "zones"

    __table_args__ = (
        UniqueConstraint(
            "room_id",
            "name",
            name="uq_zone_room_name"
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )
    room_id: Mapped[str] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=False
    )
    name: Mapped[str] = mapped_column(
        String(40),
        nullable=False
    )
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Camera(Base):
    __tablename__ = "cameras"

    id: Mapped[str] = mapped_column(
        String(40),
        primary_key=True
    )
    room_id: Mapped[str] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=False
    )
    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )
    source: Mapped[str] = mapped_column(
        String(255),
        default=""
    )
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime,
        nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utcnow
    )


class Equipment(Base):
    __tablename__ = "equipment"

    __table_args__ = (
        ForeignKeyConstraint(
            ["room_id", "zone_name"],
            ["zones.room_id", "zones.name"],
            name="fk_equipment_room_zone"
        ),
    )

    id: Mapped[str] = mapped_column(
        String(40),
        primary_key=True
    )
    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )
    room_id: Mapped[str] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=False
    )
    zone_name: Mapped[Optional[str]] = mapped_column(
        String(40),
        nullable=True
    )
    desk: Mapped[str] = mapped_column(
        String(60),
        default=""
    )
    status: Mapped[str] = mapped_column(
        String(20),
        default="Idle"
    )
    current_room_id: Mapped[Optional[str]] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=True
    )
    current_zone: Mapped[str] = mapped_column(
        String(80),
        default=""
    )
    last_camera_id: Mapped[Optional[str]] = mapped_column(
        ForeignKey("cameras.id"),
        nullable=True
    )
    last_seen: Mapped[Optional[datetime]] = mapped_column(
        DateTime,
        nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utcnow
    )


class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )
    equipment_id: Mapped[str] = mapped_column(
        ForeignKey("equipment.id"),
        nullable=False
    )
    room_id: Mapped[Optional[str]] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=True
    )
    camera_id: Mapped[Optional[str]] = mapped_column(
        ForeignKey("cameras.id"),
        nullable=True
    )
    title: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )
    detail: Mapped[str] = mapped_column(
        String(255),
        default=""
    )
    summary: Mapped[str] = mapped_column(
        String(255),
        default=""
    )
    status: Mapped[str] = mapped_column(
        String(20),
        default="Open"
    )
    css: Mapped[str] = mapped_column(
        String(2),
        default=""
    )
    verified: Mapped[bool] = mapped_column(
        Boolean,
        default=False
    )
    ref_time: Mapped[Optional[datetime]] = mapped_column(
        DateTime,
        nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utcnow
    )
    resolved_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime,
        nullable=True
    )


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )
    equipment_id: Mapped[str] = mapped_column(
        String(40),
        nullable=False
    )
    room_id: Mapped[Optional[str]] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=True
    )
    camera_id: Mapped[Optional[str]] = mapped_column(
        ForeignKey("cameras.id"),
        nullable=True
    )
    event: Mapped[str] = mapped_column(
        String(60),
        nullable=False
    )
    detail: Mapped[str] = mapped_column(
        String(255),
        default=""
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utcnow
    )


class UnlinkedTrack(Base):
    __tablename__ = "unlinked_tracks"

    # Tracker IDs are scoped to their camera.
    # Different cameras may both produce tracker ID "1".
    __table_args__ = (
        UniqueConstraint(
            "camera_id",
            "id",
            name="uq_unlinked_track_camera_id"
        ),
    )

    id: Mapped[str] = mapped_column(
        String(40),
        primary_key=True
    )
    camera_id: Mapped[str] = mapped_column(
        ForeignKey("cameras.id"),
        primary_key=True
    )
    room_id: Mapped[str] = mapped_column(
        ForeignKey("rooms.id"),
        nullable=False
    )
    conf: Mapped[float] = mapped_column(
        Float,
        default=0.0
    )
    zone: Mapped[str] = mapped_column(
        String(80),
        default=""
    )
    ignored: Mapped[bool] = mapped_column(
        Boolean,
        default=False
    )
    first_seen: Mapped[datetime] = mapped_column(
        DateTime,
        default=utcnow
    )
    last_seen: Mapped[datetime] = mapped_column(
        DateTime,
        default=utcnow
    )