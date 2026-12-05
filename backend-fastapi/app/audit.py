from typing import Any
from uuid import UUID
from sqlalchemy.orm import Session
from app.models import AuditLog, TaskVersion, Task


def record_audit_event(
    db: Session,
    *,
    task_id: UUID | None,
    actor: str,
    action: str,
    from_stage: str | None = None,
    to_stage: str | None = None,
    details: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        task_id=task_id,
        actor=actor,
        action=action,
        from_stage=from_stage,
        to_stage=to_stage,
        details=details or {},
    )
    db.add(entry)
    return entry


def snapshot_task_version(
    db: Session,
    task: Task,
    *,
    changed_by: str,
    change_reason: str,
) -> TaskVersion:
    version_row = TaskVersion(
        task_id=task.id,
        version=task.version,
        title=task.title,
        category=task.category,
        payload=task.payload,
        stage=task.stage,
        schema_errors=task.schema_errors,
        reviewer_notes=task.reviewer_notes,
        changed_by=changed_by,
        change_reason=change_reason,
    )
    db.add(version_row)
    return version_row