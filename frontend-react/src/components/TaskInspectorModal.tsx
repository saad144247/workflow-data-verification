import React, { useEffect, useState } from "react";
import { transitionTaskStage, updateTask } from "../api";
import { TaskDetailItem, TaskStage } from "../types";

interface Props {
  detail: TaskDetailItem | null;
  actor: string;
  onClose: () => void;
  onTaskUpdated: () => Promise<void>;
}

export const TaskInspectorModal: React.FC<Props> = ({
  detail,
  actor,
  onClose,
  onTaskUpdated,
}) => {
  const [title, setTitle] = useState("");
  const [payloadText, setPayloadText] = useState("{}");
  const [reviewerNotes, setReviewerNotes] = useState("");
  const [changeReason, setChangeReason] = useState(
    "Corrected payload field and re-ran validation"
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (detail) {
      setTitle(detail.title);
      setPayloadText(JSON.stringify(detail.payload, null, 2));
      setReviewerNotes(detail.reviewer_notes || "");
      setErrorMsg(null);
    }
  }, [detail]);

  if (!detail) return null;

  const errorFieldSet = new Set(
    (detail.schema_errors || []).map((err) => err.field)
  );

  const handleSaveAndRevalidate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    let parsedPayload: Record<string, unknown>;
    try {
      const parsed = JSON.parse(payloadText);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        setErrorMsg("Payload must be a JSON object.");
        return;
      }
      parsedPayload = parsed;
    } catch {
      setErrorMsg("Invalid JSON syntax.");
      return;
    }

    setSaving(true);
    try {
      await updateTask(detail.id, {
        title,
        payload: parsedPayload,
        reviewer_notes: reviewerNotes,
        change_reason: changeReason,
        actor,
        revalidate: true,
      });
      await onTaskUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (targetStage: TaskStage) => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await transitionTaskStage(detail.id, {
        target_stage: targetStage,
        actor,
        reviewer_notes: reviewerNotes,
        reason: `Transitioned to ${targetStage}`,
      });
      await onTaskUpdated();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed stage transition"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      style={{
        background: "#ffffff",
        border: "1px solid #d0d7de",
        borderRadius: 6,
        padding: 16,
        marginTop: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 16 }}>
          Task Inspector &amp; Version History (v{detail.version} · {detail.stage})
        </h2>
        <button
          type="button"
          onClick={onClose}
          style={{
            padding: "4px 10px",
            border: "1px solid #c5cdd6",
            borderRadius: 4,
            background: "#f6f8fa",
            cursor: "pointer",
          }}
        >
          Close Inspector
        </button>
      </div>

      {detail.schema_errors && detail.schema_errors.length > 0 && (
        <div
          style={{
            background: "#ffebe9",
            border: "1px solid #cf222e",
            borderRadius: 6,
            padding: 12,
            marginBottom: 14,
          }}
        >
          <strong style={{ color: "#a40e26", fontSize: 13 }}>
            Inline Schema &amp; Rule Errors ({detail.schema_errors.length})
          </strong>
          <ul style={{ margin: "6px 0 0 18px", padding: 0, fontSize: 13 }}>
            {detail.schema_errors.map((err, index) => (
              <li key={`${err.field}-${err.code}-${index}`}>
                <code
                  style={{
                    background: "#ffd7d5",
                    padding: "1px 5px",
                    borderRadius: 3,
                    fontWeight: 700,
                  }}
                >
                  {err.field}
                </code>{" "}
                [{err.code}]: {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
          Current Payload Key-Value Inspection (Error Keys Highlighted)
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {Object.entries(detail.payload || {}).map(([key, val]) => {
            const hasError = errorFieldSet.has(key);
            return (
              <div
                key={key}
                style={{
                  border: hasError ? "1px solid #cf222e" : "1px solid #d0d7de",
                  background: hasError ? "#ffebe9" : "#f6f8fa",
                  borderRadius: 4,
                  padding: "6px 10px",
                  fontSize: 12,
                }}
              >
                <strong>{key}:</strong> <code>{JSON.stringify(val)}</code>
              </div>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSaveAndRevalidate}>
        <div style={{ marginBottom: 10 }}>
          <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{
              width: "100%",
              padding: "7px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
            }}
          />
        </div>

        <div style={{ marginBottom: 10 }}>
          <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Editable Payload JSON
          </label>
          <textarea
            rows={7}
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            style={{
              width: "100%",
              padding: 8,
              border:
                errorFieldSet.size > 0
                  ? "1px solid #cf222e"
                  : "1px solid #c5cdd6",
              borderRadius: 4,
              fontFamily: "monospace",
              fontSize: 12,
            }}
          />
        </div>

        <div style={{ marginBottom: 10 }}>
          <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Reviewer Notes
          </label>
          <input
            type="text"
            value={reviewerNotes}
            onChange={(e) => setReviewerNotes(e.target.value)}
            style={{
              width: "100%",
              padding: "7px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
            }}
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Version Change Reason
          </label>
          <input
            type="text"
            value={changeReason}
            onChange={(e) => setChangeReason(e.target.value)}
            style={{
              width: "100%",
              padding: "7px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
            }}
          />
        </div>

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

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              padding: "8px 14px",
              background: "#0969da",
              color: "#ffffff",
              border: "none",
              borderRadius: 4,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Save Edit &amp; Re-Validate
          </button>

          <button
            type="button"
            disabled={saving || detail.schema_errors.length > 0}
            onClick={() => handleTransition("APPROVED")}
            style={{
              padding: "8px 14px",
              background: detail.schema_errors.length > 0 ? "#e6edf3" : "#1a7f37",
              color: detail.schema_errors.length > 0 ? "#8c959f" : "#ffffff",
              border: "none",
              borderRadius: 4,
              fontWeight: 600,
              cursor:
                detail.schema_errors.length > 0 ? "not-allowed" : "pointer",
            }}
          >
            Approve Task
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleTransition("REJECTED")}
            style={{
              padding: "8px 14px",
              background: "#cf222e",
              color: "#ffffff",
              border: "none",
              borderRadius: 4,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reject Task
          </button>
        </div>
      </form>

      <div>
        <h3 style={{ margin: "0 0 8px 0", fontSize: 14 }}>
          Version History ({detail.versions?.length || 0} snapshots)
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {(detail.versions || []).map((ver) => (
            <div
              key={ver.id}
              style={{
                border: "1px solid #d8dee4",
                borderRadius: 4,
                padding: 10,
                background: "#f6f8fa",
                fontSize: 12,
              }}
            >
              <div>
                <strong>Version {ver.version}</strong> · Stage:{" "}
                <strong>{ver.stage}</strong> · By: {ver.changed_by} ·{" "}
                {new Date(ver.created_at).toLocaleString()}
              </div>
              <div style={{ color: "#57606a", marginTop: 2 }}>
                Reason: {ver.change_reason || "—"}
              </div>
              <pre
                style={{
                  margin: "6px 0 0 0",
                  background: "#ffffff",
                  padding: 6,
                  borderRadius: 4,
                  overflowX: "auto",
                  fontSize: 11,
                }}
              >
                {JSON.stringify(ver.payload)}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};