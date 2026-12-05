import React from "react";
import { AuditLogItem } from "../types";

interface Props {
  logs: AuditLogItem[];
  onRefresh: () => Promise<void>;
}

export const AuditTrailPanel: React.FC<Props> = ({ logs, onRefresh }) => {
  return (
    <section
      style={{
        background: "#ffffff",
        border: "1px solid #d0d7de",
        borderRadius: 6,
        padding: 16,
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
        <h2 style={{ margin: 0, fontSize: 16 }}>Audit Trail ({logs.length})</h2>
        <button
          type="button"
          onClick={() => void onRefresh()}
          style={{
            padding: "4px 10px",
            border: "1px solid #c5cdd6",
            borderRadius: 4,
            background: "#f6f8fa",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Refresh
        </button>
      </div>

      {logs.length === 0 ? (
        <p style={{ fontSize: 13, color: "#57606a" }}>No audit events recorded yet.</p>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            maxHeight: 680,
            overflowY: "auto",
          }}
        >
          {logs.map((entry) => (
            <div
              key={entry.id}
              style={{
                border: "1px solid #d8dee4",
                borderRadius: 4,
                padding: 10,
                background: "#f6f8fa",
                fontSize: 12,
              }}
            >
              <div style={{ fontWeight: 700, color: "#1f2328" }}>
                {entry.action}
              </div>
              <div style={{ color: "#57606a", marginTop: 2 }}>
                Actor: <strong>{entry.actor}</strong>
                {entry.from_stage || entry.to_stage
                  ? ` · ${entry.from_stage || "NONE"} -> ${entry.to_stage || "NONE"}`
                  : ""}
              </div>
              {entry.task_id && (
                <div style={{ color: "#57606a", fontSize: 11, marginTop: 2 }}>
                  Task: <code>{entry.task_id}</code>
                </div>
              )}
              <div style={{ color: "#6e7781", fontSize: 11, marginTop: 2 }}>
                {new Date(entry.created_at).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};