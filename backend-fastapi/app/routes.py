import json
from datetime import datetime, timezone
from typing import Any
from uuid import UUID
from fastapi import APIRouter, HTTPException, Query, status
from psycopg2.extras import Json
from app.database import get_pg_connection
from app.schemas import TaskCreate, TaskUpdate, StageTransitionRequest, ValidationPreviewRequest, ValidationPreviewResponse
from app.validator import validate_task_payload

router = APIRouter(prefix="/api", tags=["Workflow & Verification"])

def _norm(val, default):
    if val is None: return default
    if isinstance(val, (dict, list)): return val
    if isinstance(val, str):
        try: return json.loads(val)
        except Exception: return default
    return default

def _fmt_task(r):
    return {
        "id": str(r["id"]), "title": r["title"], "category": r["category"],
        "payload": _norm(r["payload"], {}), "stage": r["stage"],
        "schema_errors": _norm(r["schema_errors"], []), "version": r["version"],
        "reviewer_notes": r["reviewer_notes"] or "", "created_by": r["created_by"],
        "updated_by": r["updated_by"],
        "created_at": r["created_at"].isoformat() if hasattr(r["created_at"], "isoformat") else str(r["created_at"]),
        "updated_at": r["updated_at"].isoformat() if hasattr(r["updated_at"], "isoformat") else str(r["updated_at"]),
    }
def _fmt_ver(v):
    return {
        "id": str(v["id"]), "task_id": str(v["task_id"]), "version": v["version"],
        "title": v["title"], "category": v["category"], "payload": _norm(v["payload"], {}),
        "stage": v["stage"], "schema_errors": _norm(v["schema_errors"], []),
        "reviewer_notes": v["reviewer_notes"] or "", "changed_by": v["changed_by"],
        "change_reason": v["change_reason"] or "",
        "created_at": v["created_at"].isoformat() if hasattr(v["created_at"], "isoformat") else str(v["created_at"]),
    }

def _snap(cur, t, by, reason):
    cur.execute("INSERT INTO task_versions (task_id, version, title, category, payload, stage, schema_errors, reviewer_notes, changed_by, change_reason) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)", (str(t["id"]), t["version"], t["title"], t["category"], Json(_norm(t["payload"], {})), t["stage"], Json(_norm(t["schema_errors"], [])), t["reviewer_notes"] or "", by, reason))

def _audit(cur, tid, actor, action, f_stage, t_stage, details):
    cur.execute("INSERT INTO audit_logs (task_id, actor, action, from_stage, to_stage, details) VALUES (%s, %s, %s, %s, %s, %s)", (str(tid) if tid else None, actor, action, f_stage, t_stage, Json(details)))

@router.get("/health")
def health_check():
    return {"status": "ok", "service": "fastapi-validation-backend"}

@router.post("/validate/preview", response_model=ValidationPreviewResponse)
def preview_validation(body: ValidationPreviewRequest):
    errs = validate_task_payload(body.category, body.payload)
    return ValidationPreviewResponse(valid=len(errs) == 0, errors=errs)

@router.get("/tasks")
def list_tasks(stage: str | None = Query(default=None), category: str | None = Query(default=None), search: str | None = Query(default=None)):
    sql, params = "SELECT * FROM tasks WHERE 1=1", []
    if stage and stage == "ALL": sql += " AND stage = %s"; params.append(stage)
    if category and category == "ALL": sql += " AND category = %s"; params.append(category)
    if search and search.strip(): sql += " AND title ILIKE %s"; params.append("%" + search.strip() + "%")
    sql += " ORDER BY updated_at DESC"
    conn = get_pg_connection()
    try:
        with conn.cursor() as cur: cur.execute(sql, params); rows = cur.fetchall()
        return [_fmt_task(r) for r in rows]
    finally: conn.close()
@router.get("/tasks/{task_id}")
def get_task_detail(task_id: UUID):
    conn = get_pg_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM tasks WHERE id = %s", (str(task_id),)); t = cur.fetchone()
            if not t: raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
            cur.execute("SELECT * FROM task_versions WHERE task_id = %s ORDER BY version DESC", (str(task_id),)); vers = cur.fetchall()
        out = _fmt_task(t); out["versions"] = [_fmt_ver(v) for v in vers]; return out
    finally: conn.close()

@router.post("/tasks", status_code=status.HTTP_201_CREATED)
def create_task(body: TaskCreate):
    errs = validate_task_payload(body.category, body.payload); ed = [e.model_dump() for e in errs]
    st = ("PEER_REVIEW" if len(errs) == 0 else "AUTOMATED_CHECK") if body.auto_validate else "DRAFT"
    act = ("AUTOMATED_VALIDATION_PASSED" if len(errs) == 0 else "AUTOMATED_VALIDATION_FAILED") if body.auto_validate else "TASK_CREATED_DRAFT"
    notes = ("Passed automated schema and rule checks; queued for peer review." if len(errs) == 0 else f"Detected {len(errs)} validation issue(s) during automated check.") if body.auto_validate else "Saved as draft."
    now = datetime.now(timezone.utc); conn = get_pg_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("INSERT INTO tasks (title, category, payload, stage, schema_errors, version, reviewer_notes, created_by, updated_by, created_at, updated_at) VALUES (%s, %s, %s, %s, %s, 1, %s, %s, %s, %s, %s) RETURNING *", (body.title.strip(), body.category, Json(body.payload), st, Json(ed), notes, body.actor, "validation_engine" if body.auto_validate else body.actor, now, now))
            row = cur.fetchone(); _snap(cur, row, body.actor, "Initial task creation and automated validation"); _audit(cur, row["id"], "validation_engine" if body.auto_validate else body.actor, act, "DRAFT", st, {"error_count": len(errs), "version": 1})
        conn.commit(); return _fmt_task(row)
    finally: conn.close()

@router.patch("/tasks/{task_id}")
def update_task(task_id: UUID, body: TaskUpdate):
    conn = get_pg_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM tasks WHERE id = %s", (str(task_id),)); ex = cur.fetchone()
            if not ex: raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
            prev_st = ex["stage"]; title = body.title.strip() if body.title is not None else ex["title"]; cat = body.category if body.category is not None else ex["category"]; pay = body.payload if body.payload is not None else _norm(ex["payload"], {}); notes = body.reviewer_notes if body.reviewer_notes is not None else (ex["reviewer_notes"] or "")
            errs = validate_task_payload(cat, pay); ed = [e.model_dump() for e in errs]; st = ex["stage"]
            if body.revalidate:
                if len(errs) == 0 and st in ("DRAFT", "AUTOMATED_CHECK", "REJECTED"): st = "PEER_REVIEW"
                elif len(errs) > 0 and st in ("DRAFT", "PEER_REVIEW", "APPROVED"): st = "AUTOMATED_CHECK"
            nv = int(ex["version"]) + 1; now = datetime.now(timezone.utc)
            cur.execute("UPDATE tasks SET title = %s, category = %s, payload = %s, stage = %s, schema_errors = %s, version = %s, reviewer_notes = %s, updated_by = %s, updated_at = %s WHERE id = %s RETURNING *", (title, cat, Json(pay), st, Json(ed), nv, notes, body.actor, now, str(task_id)))
            row = cur.fetchone(); _snap(cur, row, body.actor, body.change_reason); _audit(cur, row["id"], body.actor, "TASK_UPDATED_AND_VALIDATED", prev_st, st, {"version": nv, "error_count": len(errs), "change_reason": body.change_reason})
        conn.commit(); return _fmt_task(row)
    finally: conn.close()

@router.post("/tasks/{task_id}/transition")
def transition_task_stage(task_id: UUID, body: StageTransitionRequest):
    conn = get_pg_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM tasks WHERE id = %s", (str(task_id),)); ex = cur.fetchone()
            if not ex: raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
            pay = _norm(ex["payload"], {}); errs = validate_task_payload(ex["category"], pay); ed = [e.model_dump() for e in errs]
            if body.target_stage == "APPROVED" and len(errs) > 0: raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot approve task while schema validation errors exist.")
            if body.target_stage == "PEER_REVIEW" and len(errs) > 0: raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot move task to PEER_REVIEW while validation errors remain.")
            f_st = ex["stage"]; notes = body.reviewer_notes if body.reviewer_notes else (ex["reviewer_notes"] or ""); nv = int(ex["version"]) + 1; now = datetime.now(timezone.utc)
            cur.execute("UPDATE tasks SET stage = %s, schema_errors = %s, reviewer_notes = %s, version = %s, updated_by = %s, updated_at = %s WHERE id = %s RETURNING *", (body.target_stage, Json(ed), notes, nv, body.actor, now, str(task_id)))
            row = cur.fetchone(); am = {"DRAFT": "MOVED_TO_DRAFT", "AUTOMATED_CHECK": "MOVED_TO_AUTOMATED_CHECK", "PEER_REVIEW": "MOVED_TO_PEER_REVIEW", "APPROVED": "TASK_APPROVED", "REJECTED": "TASK_REJECTED"}
            _snap(cur, row, body.actor, body.reason or f"Stage transition {f_st} -> {body.target_stage}"); _audit(cur, row["id"], body.actor, am[body.target_stage], f_st, body.target_stage, {"version": nv, "reason": body.reason, "reviewer_notes": notes})
        conn.commit(); return _fmt_task(row)
    finally: conn.close()

@router.get("/audit-logs")
def get_audit_logs(task_id: UUID | None = Query(default=None), limit: int = Query(default=100, ge=1, le=500)):
    sql, params = "SELECT * FROM audit_logs", []
    if task_id is not None: sql += " WHERE task_id = %s"; params.append(str(task_id))
    sql += " ORDER BY created_at DESC LIMIT %s"; params.append(limit)
    conn = get_pg_connection()
    try:
        with conn.cursor() as cur: cur.execute(sql, params); rows = cur.fetchall()
        return [{"id": str(r["id"]), "task_id": str(r["task_id"]) if r["task_id"] else None, "actor": r["actor"], "action": r["action"], "from_stage": r["from_stage"], "to_stage": r["to_stage"], "details": _norm(r["details"], {}), "created_at": r["created_at"].isoformat() if hasattr(r["created_at"], "isoformat") else str(r["created_at"])} for r in rows]
    finally: conn.close()
