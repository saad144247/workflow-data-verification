import {
  AuditLogItem,
  BatchUploadResponse,
  TaskCategory,
  TaskDetailItem,
  TaskItem,
  TaskStage,
} from "./types";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
const NODE_BASE =
  import.meta.env.VITE_NODE_SERVICE_URL || "http://localhost:4000";

export async function fetchTasks(filters?: {
  stage?: string;
  category?: string;
  search?: string;
}): Promise<TaskItem[]> {
  const params = new URLSearchParams();
  if (filters?.stage && filters.stage !== "ALL") {
    params.set("stage", filters.stage);
  }
  if (filters?.category && filters.category !== "ALL") {
    params.set("category", filters.category);
  }
  if (filters?.search && filters.search.trim()) {
    params.set("search", filters.search.trim());
  }

  const query = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(`${API_BASE}/api/tasks${query}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch tasks (${res.status})`);
  }
  return res.json();
}

export async function fetchTaskDetail(taskId: string): Promise<TaskDetailItem> {
  const res = await fetch(`${API_BASE}/api/tasks/${taskId}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch task detail (${res.status})`);
  }
  return res.json();
}

export async function createTask(input: {
  title: string;
  category: TaskCategory;
  payload: Record<string, unknown>;
  actor: string;
  auto_validate: boolean;
}): Promise<TaskItem> {
  const res = await fetch(`${API_BASE}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create task (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function updateTask(
  taskId: string,
  input: {
    title?: string;
    category?: TaskCategory;
    payload?: Record<string, unknown>;
    reviewer_notes?: string;
    change_reason?: string;
    actor: string;
    revalidate?: boolean;
  }
): Promise<TaskItem> {
  const res = await fetch(`${API_BASE}/api/tasks/${taskId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to update task (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function transitionTaskStage(
  taskId: string,
  input: {
    target_stage: TaskStage;
    actor: string;
    reviewer_notes?: string;
    reason?: string;
  }
): Promise<TaskItem> {
  const res = await fetch(`${API_BASE}/api/tasks/${taskId}/transition`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    throw new Error(
      errData?.detail || `Stage transition failed (${res.status})`
    );
  }
  return res.json();
}

export async function uploadBatch(input: {
  format: "csv" | "json";
  content: string;
  actor: string;
}): Promise<BatchUploadResponse> {
  const res = await fetch(`${NODE_BASE}/api/batch/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    throw new Error(errData?.error || `Batch upload failed (${res.status})`);
  }
  return res.json();
}

export async function fetchAuditLogs(taskId?: string): Promise<AuditLogItem[]> {
  const url = taskId
    ? `${API_BASE}/api/audit-logs?task_id=${encodeURIComponent(taskId)}&limit=100`
    : `${API_BASE}/api/audit-logs?limit=100`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch audit logs (${res.status})`);
  }
  return res.json();
}