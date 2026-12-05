# Full-Stack Workflow & Data Verification Tooling

A full-stack task ingestion, automated schema validation, human-in-the-loop verification, version history, and audit trail platform built with **TypeScript**, **React**, **Python (FastAPI)**, **Node.js (Express)**, **PostgreSQL**, and **Docker**.

## Architecture Overview

The system separates high-throughput batch parsing/ingestion, deterministic schema validation, relational persistence with immutable version snapshots, and interactive human review:

- **React + TypeScript Frontend (`frontend-react/`)**: Provides single-task creation, CSV/JSON batch upload controls, stage/category/search queue filtering, inline field-level error highlighting, payload editing with re-validation, full task version history inspection, and live audit logs.
- **FastAPI Validation Backend (`backend-fastapi/`)**: Exposes REST endpoints for task creation, automated validation rule evaluation, payload edits with version incrementation, stage transitions (`DRAFT -> AUTOMATED_CHECK -> PEER_REVIEW -> APPROVED` and `REJECTED`), version snapshots, and audit event logging.
- **Node.js Batch Service (`node-service/`)**: Parses CSV and JSON batch payloads (`csv-parse` and JSON normalization), dispatches normalized tasks to FastAPI for automated validation, and records batch summary audit events in PostgreSQL.
- **PostgreSQL Database (`db/init.sql`)**: Stores `tasks`, immutable `task_versions` snapshots per revision, and chronological `audit_logs` with indexes and seed records.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Nginx (production container)
- **Validation Backend**: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Uvicorn
- **Batch Ingestion Service**: Node.js 20, TypeScript, Express, `csv-parse`, `pg`
- **Database**: PostgreSQL 16 (`pgcrypto`, `JSONB`, foreign keys, unique version constraints)
- **Containerization**: Docker & Docker Compose

## Multi-Stage Approval Pipeline

1. **DRAFT**: Initial record created when automated validation is disabled or prior to stage advancement.
2. **AUTOMATED_CHECK**: FastAPI evaluates category-specific rules and confidence thresholds. Records with errors stay in `AUTOMATED_CHECK` with structured `schema_errors` attached.
3. **PEER_REVIEW**: Records passing all automated validation rules advance into `PEER_REVIEW` for human verification.
4. **APPROVED**: Reviewers approve clean records (blocked by the backend if `schema_errors` exist).
5. **REJECTED**: Reviewers can reject invalid or disputed records at any point with notes and audit logging.

## Validation, Version History & Audit Workflow

- **Inline Schema Error Highlighting**: Each validation failure produces `{ field, code, message }`. The React queue flags affected tasks, and the inspector highlights offending keys and displays field-specific error details.
- **Version History**: Every creation, edit/re-validation, or stage transition increments `task.version` and writes a snapshot row into `task_versions`.
- **Audit Trail**: Every automated check, batch ingestion, payload update, and stage transition writes a structured entry into `audit_logs` containing `actor`, `action`, `from_stage`, `to_stage`, `details`, and `created_at`.

## Running with Docker Compose

1. Clone the repository and copy the environment file:
   ```bash
   cp .env.example .env