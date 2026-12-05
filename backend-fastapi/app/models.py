import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Text, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Task(Base):
    __tablename__ = "tasks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(200), nullable=False)
    category = Column(String(64), nullable=False, index=True)
    payload = Column(JSONB, nullable=False, default=dict)
    stage = Column(String(32), nullable=False, default="DRAFT", index=True)
    schema_errors = Column(JSONB, nullable=False, default=list)
    version = Column(Integer, nullable=False, default=1)
    reviewer_notes = Column(Text, nullable=False, default="")
    created_by = Column(String(120), nullable=False, default="system_user")
    updated_by = Column(String(120), nullable=False, default="system_user")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    versions = relationship(
        "TaskVersion",
        back_populates="task",
        cascade="all, delete-orphan",
        order_by="desc(TaskVersion.version)",
    )
    audit_logs = relationship(
        "AuditLog",
        back_populates="task",
        order_by="desc(AuditLog.created_at)",
    )


class TaskVersion(Base):
    __tablename__ = "task_versions"
    __table_args__ = (UniqueConstraint("task_id", "version", name="uq_task_version"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id = Column(UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    version = Column(Integer, nullable=False)
    title = Column(String(200), nullable=False)
    category = Column(String(64), nullable=False)
    payload = Column(JSONB, nullable=False, default=dict)
    stage = Column(String(32), nullable=False)
    schema_errors = Column(JSONB, nullable=False, default=list)
    reviewer_notes = Column(Text, nullable=False, default="")
    changed_by = Column(String(120), nullable=False)
    change_reason = Column(String(255), nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    task = relationship("Task", back_populates="versions")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id = Column(UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True)
    actor = Column(String(120), nullable=False)
    action = Column(String(64), nullable=False)
    from_stage = Column(String(32), nullable=True)
    to_stage = Column(String(32), nullable=True)
    details = Column(JSONB, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)

    task = relationship("Task", back_populates="audit_logs")