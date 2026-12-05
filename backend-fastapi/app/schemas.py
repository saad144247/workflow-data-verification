from datetime import datetime
from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict

TaskStage = Literal["DRAFT", "AUTOMATED_CHECK", "PEER_REVIEW", "APPROVED", "REJECTED"]
TaskCategory = Literal[
    "financial_record",
    "medical_annotation",
    "logistics_manifest",
    "entity_extraction",
    "general_record",
]


class SchemaErrorItem(BaseModel):
    field: str
    code: str
    message: str


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    category: TaskCategory = "general_record"
    payload: dict[str, Any] = Field(default_factory=dict)
    actor: str = Field(default="operator_ui", min_length=1, max_length=120)
    auto_validate: bool = True


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    category: TaskCategory | None = None
    payload: dict[str, Any] | None = None
    reviewer_notes: str | None = Field(default=None, max_length=2000)
    change_reason: str = Field(default="Edited record in verification queue", max_length=255)
    actor: str = Field(default="reviewer_ui", min_length=1, max_length=120)
    revalidate: bool = True


class StageTransitionRequest(BaseModel):
    target_stage: TaskStage
    actor: str = Field(default="reviewer_ui", min_length=1, max_length=120)
    reviewer_notes: str = Field(default="", max_length=2000)
    reason: str = Field(default="", max_length=255)


class TaskVersionResponse(BaseModel):
    id: UUID
    task_id: UUID
    version: int
    title: str
    category: str
    payload: dict[str, Any]
    stage: str
    schema_errors: list[SchemaErrorItem]
    reviewer_notes: str
    changed_by: str
    change_reason: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TaskResponse(BaseModel):
    id: UUID
    title: str
    category: str
    payload: dict[str, Any]
    stage: str
    schema_errors: list[SchemaErrorItem]
    version: int
    reviewer_notes: str
    created_by: str
    updated_by: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TaskDetailResponse(TaskResponse):
    versions: list[TaskVersionResponse] = Field(default_factory=list)


class AuditLogResponse(BaseModel):
    id: UUID
    task_id: UUID | None
    actor: str
    action: str
    from_stage: str | None
    to_stage: str | None
    details: dict[str, Any]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ValidationPreviewRequest(BaseModel):
    category: TaskCategory
    payload: dict[str, Any]


class ValidationPreviewResponse(BaseModel):
    valid: bool
    errors: list[SchemaErrorItem]