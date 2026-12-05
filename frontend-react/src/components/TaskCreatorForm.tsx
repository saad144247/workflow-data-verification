import React, { useState } from "react";
import { createTask } from "../api";
import { TaskCategory, TaskItem } from "../types";

interface Props {
  actor: string;
  onTaskCreated: (task: TaskItem) => void;
}

const SAMPLE_PAYLOADS: Record<TaskCategory, string> = {
  financial_record: JSON.stringify(
    {
      record_id: "INV-9920",
      amount: 2450.0,
      currency: "USD",
      confidence: 0.94,
    },
    null,
    2
  ),
  medical_annotation: JSON.stringify(
    {
      patient_ref: "PT-4012",
      panel_code: "HGB-10",
      confidence: 0.88,
      verified_by_clinician: true,
    },
    null,
    2
  ),
  logistics_manifest: JSON.stringify(
    {
      shipment_id: "SHP-8810",
      weight_kg: 118.4,
      origin: "KHI",
      destination: "LHR",
      confidence: 0.97,
    },
    null,
    2
  ),
  entity_extraction: JSON.stringify(
    {
      source_text: "Acme Corp acquired Beta Labs in Q4 2026 for $14M.",
      entities: ["Acme Corp", "Beta Labs", "Q4 2026"],
      confidence: 0.91,
    },
    null,
    2
  ),
  general_record: JSON.stringify(
    {
      record_key: "DOC-001",
      value: "Verified sample entry",
      confidence: 0.9,
    },
    null,
    2
  ),
};

export const TaskCreatorForm: React.FC<Props> = ({ actor, onTaskCreated }) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("financial_record");
  const [payloadText, setPayloadText] = useState(
    SAMPLE_PAYLOADS.financial_record
  );
  const [autoValidate, setAutoValidate] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCategoryChange = (nextCategory: TaskCategory) => {
    setCategory(nextCategory);
    setPayloadText(SAMPLE_PAYLOADS[nextCategory]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    let parsedPayload: Record<string, unknown>;
    try {
      const parsed = JSON.parse(payloadText);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        setErrorMsg("Payload must be a valid JSON object.");
        return;
      }
      parsedPayload = parsed;
    } catch {
      setErrorMsg("Invalid JSON syntax in payload.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createTask({
        title: title.trim() || `${category} task`,
        category,
        payload: parsedPayload,
        actor,
        auto_validate: autoValidate,
      });
      setTitle("");
      onTaskCreated(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      style={{
        background: "#ffffff",
        border: "1px solid #d0d7de",
        borderRadius: 6,
        padding: 16,
      }}
    >
      <h2 style={{ margin: "0 0 12px 0", fontSize: 16 }}>Create Single Task</h2>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: 10 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
            Task Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Invoice #INV-9920 Check"
            required
            minLength={3}
            style={{
              width: "100%",
              padding: "8px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
            }}
          />
        </div>

        <div style={{ marginBottom: 10 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
            Schema Category
          </label>
          <select
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value as TaskCategory)}
            style={{
              width: "100%",
              padding: "8px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
              background: "#fff",
            }}
          >
            <option value="financial_record">financial_record</option>
            <option value="medical_annotation">medical_annotation</option>
            <option value="logistics_manifest">logistics_manifest</option>
            <option value="entity_extraction">entity_extraction</option>
            <option value="general_record">general_record</option>
          </select>
        </div>

        <div style={{ marginBottom: 10 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
            Task Data Payload (JSON)
          </label>
          <textarea
            rows={7}
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            style={{
              width: "100%",
              padding: 8,
              border: "1px solid #c5cdd6",
              borderRadius: 4,
              fontFamily: "monospace",
              fontSize: 12,
            }}
          />
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13,
            marginBottom: 12,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={autoValidate}
            onChange={(e) => setAutoValidate(e.target.checked)}
          />
          Run FastAPI automated validation immediately on creation
        </label>

        {errorMsg && (
          <div
            style={{
              background: "#ffebe9",
              border: "1px solid #cf222e",
              color: "#a40e26",
              padding: "8px 10px",
              borderRadius: 4,
              fontSize: 12,
              marginBottom: 10,
            }}
          >
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          style={{
            width: "100%",
            padding: "9px 14px",
            background: "#0969da",
            color: "#ffffff",
            border: "none",
            borderRadius: 4,
            fontWeight: 600,
            cursor: submitting ? "not-allowed" : "pointer",
          }}
        >
          {submitting ? "Submitting..." : "Submit Task"}
        </button>
      </form>
    </section>
  );
};