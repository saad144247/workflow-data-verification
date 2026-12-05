CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    stage VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    schema_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
    version INTEGER NOT NULL DEFAULT 1,
    reviewer_notes TEXT NOT NULL DEFAULT '',
    created_by VARCHAR(120) NOT NULL DEFAULT 'system_user',
    updated_by VARCHAR(120) NOT NULL DEFAULT 'system_user',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tasks_stage CHECK (
        stage IN ('DRAFT', 'AUTOMATED_CHECK', 'PEER_REVIEW', 'APPROVED', 'REJECTED')
    )
);

CREATE TABLE IF NOT EXISTS task_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    payload JSONB NOT NULL,
    stage VARCHAR(32) NOT NULL,
    schema_errors JSONB NOT NULL,
    reviewer_notes TEXT NOT NULL DEFAULT '',
    changed_by VARCHAR(120) NOT NULL,
    change_reason VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (task_id, version)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
    actor VARCHAR(120) NOT NULL,
    action VARCHAR(64) NOT NULL,
    from_stage VARCHAR(32),
    to_stage VARCHAR(32),
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_stage ON tasks(stage);
CREATE INDEX IF NOT EXISTS idx_tasks_category ON tasks(category);
CREATE INDEX IF NOT EXISTS idx_tasks_updated_at ON tasks(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_versions_task_id ON task_versions(task_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_task_id ON audit_logs(task_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- Seed initial realistic tasks across workflow stages
INSERT INTO tasks (
    id, title, category, payload, stage, schema_errors, version, reviewer_notes, created_by, updated_by
) VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'Billing Record #INV-9041 Verification',
    'financial_record',
    '{"record_id": "INV-9041", "amount": 1450.75, "currency": "USD", "confidence": 0.96, "source_doc": "inv_9041.pdf"}'::jsonb,
    'PEER_REVIEW',
    '[]'::jsonb,
    2,
    'Automated schema and confidence checks passed.',
    'ingestion_bot',
    'validation_engine'
),
(
    '22222222-2222-4222-8222-222222222222',
    'Clinical Lab Panel #LAB-308 Extraction',
    'medical_annotation',
    '{"patient_ref": "PT-7721", "panel_code": "CBC-01", "confidence": 0.62, "verified_by_clinician": false}'::jsonb,
    'AUTOMATED_CHECK',
    '[{"field": "confidence", "code": "LOW_CONFIDENCE", "message": "Confidence 0.62 is below required threshold 0.80 for medical_annotation."}, {"field": "verified_by_clinician", "code": "CLINICIAN_REQUIRED", "message": "verified_by_clinician must be true before peer review."}]'::jsonb,
    1,
    'Flagged automatically due to low confidence and missing clinician sign-off.',
    'ocr_pipeline',
    'validation_engine'
),
(
    '33333333-3333-4333-8333-333333333333',
    'Shipping Manifest #SHP-5512 Check',
    'logistics_manifest',
    '{"shipment_id": "SHP-5512", "weight_kg": 42.5, "origin": "KHI", "destination": "DXB", "confidence": 0.99}'::jsonb,
    'APPROVED',
    '[]'::jsonb,
    3,
    'Verified weights and IATA codes against waybill.',
    'manifest_worker',
    'qa_reviewer_01'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO task_versions (
    task_id, version, title, category, payload, stage, schema_errors, reviewer_notes, changed_by, change_reason
) VALUES
(
    '11111111-1111-4111-8111-111111111111',
    1,
    'Billing Record #INV-9041 Verification',
    'financial_record',
    '{"record_id": "INV-9041", "amount": 1450.75, "currency": "USD", "confidence": 0.96}'::jsonb,
    'DRAFT',
    '[]'::jsonb,
    'Initial draft created.',
    'ingestion_bot',
    'Initial task creation'
),
(
    '11111111-1111-4111-8111-111111111111',
    2,
    'Billing Record #INV-9041 Verification',
    'financial_record',
    '{"record_id": "INV-9041", "amount": 1450.75, "currency": "USD", "confidence": 0.96, "source_doc": "inv_9041.pdf"}'::jsonb,
    'PEER_REVIEW',
    '[]'::jsonb,
    'Automated schema and confidence checks passed.',
    'validation_engine',
    'Automated validation passed; queued for peer review'
),
(
    '22222222-2222-4222-8222-222222222222',
    1,
    'Clinical Lab Panel #LAB-308 Extraction',
    'medical_annotation',
    '{"patient_ref": "PT-7721", "panel_code": "CBC-01", "confidence": 0.62, "verified_by_clinician": false}'::jsonb,
    'AUTOMATED_CHECK',
    '[{"field": "confidence", "code": "LOW_CONFIDENCE", "message": "Confidence 0.62 is below required threshold 0.80 for medical_annotation."}, {"field": "verified_by_clinician", "code": "CLINICIAN_REQUIRED", "message": "verified_by_clinician must be true before peer review."}]'::jsonb,
    'Flagged automatically due to low confidence and missing clinician sign-off.',
    'validation_engine',
    'Automated validation found schema/threshold issues'
),
(
    '33333333-3333-4333-8333-333333333333',
    3,
    'Shipping Manifest #SHP-5512 Check',
    'logistics_manifest',
    '{"shipment_id": "SHP-5512", "weight_kg": 42.5, "origin": "KHI", "destination": "DXB", "confidence": 0.99}'::jsonb,
    'APPROVED',
    '[]'::jsonb,
    'Verified weights and IATA codes against waybill.',
    'qa_reviewer_01',
    'Approved after peer review'
)
ON CONFLICT (task_id, version) DO NOTHING;

INSERT INTO audit_logs (
    task_id, actor, action, from_stage, to_stage, details
) VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'validation_engine',
    'AUTOMATED_VALIDATION_PASSED',
    'DRAFT',
    'PEER_REVIEW',
    '{"error_count": 0, "version": 2}'::jsonb
),
(
    '22222222-2222-4222-8222-222222222222',
    'validation_engine',
    'AUTOMATED_VALIDATION_FAILED',
    'DRAFT',
    'AUTOMATED_CHECK',
    '{"error_count": 2, "version": 1}'::jsonb
),
(
    '33333333-3333-4333-8333-333333333333',
    'qa_reviewer_01',
    'TASK_APPROVED',
    'PEER_REVIEW',
    'APPROVED',
    '{"version": 3}'::jsonb
);