export type TaskStage =
  | "DRAFT"
  | "AUTOMATED_CHECK"
  | "PEER_REVIEW"
  | "APPROVED"
  | "REJECTED";

export type TaskCategory =
  | "financial_record"
  | "medical_annotation"
  | "logistics_manifest"
  | "entity_extraction"
  | "general_record";

export interface SchemaErrorItem {
  field: string;
  code: string;
  message: string;
}

export interface TaskItem {
  id: string;
  title: string;
  category: TaskCategory;
  payload: Record<string, unknown>;
  stage: TaskStage;
  schema_errors: SchemaErrorItem[];
  version: number;
  reviewer_notes: string;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface TaskVersionItem {
  id: string;
  task_id: string;
  version: number;
  title: string;
  category: string;
  payload: Record<string, unknown>;
  stage: string;
  schema_errors: SchemaErrorItem[];
  reviewer_notes: string;
  changed_by: string;
  change_reason: string;
  created_at: string;
}

export interface TaskDetailItem extends TaskItem {
  versions: TaskVersionItem[];
}

export interface AuditLogItem {
  id: string;
  task_id: string | null;
  actor: string;
  action: string;
  from_stage: string | null;
  to_stage: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface BatchUploadResponse {
  total_parsed: number;
  ingested_count: number;
  failed_count: number;
  tasks: TaskItem[];
  errors: { index: number; title: string; error: string }[];
}