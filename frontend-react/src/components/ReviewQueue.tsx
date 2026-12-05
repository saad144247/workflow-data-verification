import React from "react";
import { TaskItem, TaskStage } from "../types";

interface Props {
  tasks: TaskItem[];
  selectedTaskId: string | null;
  stageFilter: string;
  categoryFilter: string;
  searchQuery: string;
  onStageFilterChange: (stage: string) => void;
  onCategoryFilterChange: (category: string) => void;
  onSearchQueryChange: (q: string) => void;
  onSelectTask: (taskId: string) => void;
  onQuickTransition: (taskId: string, stage: TaskStage) => Promise<void>;
}

const STAGE_STYLES: Record<
  TaskStage,
  { bg: string; fg: string; border: string }
> = {
  DRAFT: { bg: "#eff1f3", fg: "#424a53", border: "#afb8c1" },
  AUTOMATED_CHECK: { bg: "#fff8c5", fg: "#7d4e00", border: "#d4a72c" },
  PEER_REVIEW: { bg: "#ddf4ff", fg: "#0969da", border: "#54aeff" },
  APPROVED: { bg: "#dafbe1", fg: "#116329", border: "#4ac26b" },
  REJECTED: { bg: "#ffebe9", fg: "#a40e26", border: "#ff8182" },
};

export const ReviewQueue: React.FC<Props> = ({
  tasks,
  selectedTaskId,
  stageFilter,
  categoryFilter,
  searchQuery,
  onStageFilterChange,
  onCategoryFilterChange,
  onSearchQueryChange,
  onSelectTask,
  onQuickTransition,
}) => {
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
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 16 }}>
          Verification Queue ({tasks.length})
        </h2>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search title..."
            style={{
              padding: "6px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
              fontSize: 13,
            }}
          />

          <select
            value={stageFilter}
            onChange={(e) => onStageFilterChange(e.target.value)}
            style={{
              padding: "6px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
              fontSize: 13,
              background: "#fff",
            }}
          >
            <option value="ALL">All Stages</option>
            <option value="DRAFT">DRAFT</option>
            <option value="AUTOMATED_CHECK">AUTOMATED_CHECK</option>
            <option value="PEER_REVIEW">PEER_REVIEW</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            style={{
              padding: "6px 10px",
              border: "1px solid #c5cdd6",
              borderRadius: 4,
              fontSize: 13,
              background: "#fff",
            }}
          >
            <option value="ALL">All Categories</option>
            <option value="financial_record">financial_record</option>
            <option value="medical_annotation">medical_annotation</option>
            <option value="logistics_manifest">logistics_manifest</option>
            <option value="entity_extraction">entity_extraction</option>
            <option value="general_record">general_record</option>
          </select>
        </div>
      </div>

      {tasks.length === 0 ? (
        <p style={{ color: "#57606a", fontSize: 14, margin: "16px 0" }}>
          No tasks match the current filters.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {tasks.map((task) => {
            const badge = STAGE_STYLES[task.stage] || STAGE_STYLES.DRAFT;
            const isSelected = task.id === selectedTaskId;
            const errorCount = task.schema_errors?.length || 0;

            return (
              <div
                key={task.id}
                onClick={() => onSelectTask(task.id)}
                style={{
                  border: isSelected
                    ? "2px solid #0969da"
                    : "1px solid #d0d7de",
                  borderRadius: 6,
                  padding: 12,
                  background: isSelected ? "#f6faff" : "#ffffff",
                  cursor: "pointer",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 14 }}>{task.title}</strong>
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: 12,
                        color: "#57606a",
                      }}
                    >
                      [{task.category}] · v{task.version}
                    </span>
                  </div>

                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 12,
                      background: badge.bg,
                      color: badge.fg,
                      border: `1px solid ${badge.border}`,
                    }}
                  >
                    {task.stage}
                  </span>
                </div>

                {errorCount > 0 && (
                  <div
                    style={{
                      background: "#ffebe9",
                      borderLeft: "3px solid #cf222e",
                      padding: "6px 8px",
                      marginBottom: 8,
                      fontSize: 12,
                    }}
                  >
                    <strong>
                      {errorCount} Schema Error{errorCount > 1 ? "s" : ""}:
                    </strong>{" "}
                    {task.schema_errors
                      .map((err) => `${err.field} (${err.code})`)
                      .join(", ")}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontSize: 12, color: "#57606a" }}>
                    {task.reviewer_notes || "No reviewer notes"}
                  </span>

                  <div
                    style={{ display: "flex", gap: 6 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={errorCount > 0 || task.stage === "APPROVED"}
                      onClick={() => onQuickTransition(task.id, "APPROVED")}
                      style={{
                        padding: "4px 10px",
                        fontSize: 12,
                        fontWeight: 600,
                        borderRadius: 4,
                        border: "1px solid #1a7f37",
                        background:
                          errorCount > 0 || task.stage === "APPROVED"
                            ? "#e6edf3"
                            : "#dafbe1",
                        color:
                          errorCount > 0 || task.stage === "APPROVED"
                            ? "#8c959f"
                            : "#116329",
                        cursor:
                          errorCount > 0 || task.stage === "APPROVED"
                            ? "not-allowed"
                            : "pointer",
                      }}
                    >
                      Approve
                    </button>

                    <button
                      type="button"
                      disabled={task.stage === "REJECTED"}
                      onClick={() => onQuickTransition(task.id, "REJECTED")}
                      style={{
                        padding: "4px 10px",
                        fontSize: 12,
                        fontWeight: 600,
                        borderRadius: 4,
                        border: "1px solid #cf222e",
                        background:
                          task.stage === "REJECTED" ? "#e6edf3" : "#ffebe9",
                        color:
                          task.stage === "REJECTED" ? "#8c959f" : "#a40e26",
                        cursor:
                          task.stage === "REJECTED" ? "not-allowed" : "pointer",
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};