import { useCallback, useEffect, useState } from "react";
import {
  fetchAuditLogs,
  fetchTaskDetail,
  fetchTasks,
  transitionTaskStage,
} from "./api";
import {
  AuditLogItem,
  TaskDetailItem,
  TaskItem,
  TaskStage,
} from "./types";
import { TaskCreatorForm } from "./components/TaskCreatorForm";
import { BatchUploader } from "./components/BatchUploader";
import { ReviewQueue } from "./components/ReviewQueue";
import { TaskInspectorModal } from "./components/TaskInspectorModal";
import { AuditTrailPanel } from "./components/AuditTrailPanel";

export function App() {
  const [actor, setActor] = useState("reviewer_saad");
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<TaskDetailItem | null>(
    null
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [stageFilter, setStageFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [bannerError, setBannerError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      setBannerError(null);
      const [taskList, logs] = await Promise.all([
        fetchTasks({
          stage: stageFilter,
          category: categoryFilter,
          search: searchQuery,
        }),
        fetchAuditLogs(),
      ]);
      setTasks(taskList);
      setAuditLogs(logs);

      if (selectedTaskId) {
        const detail = await fetchTaskDetail(selectedTaskId);
        setSelectedDetail(detail);
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to load workspace data"
      );
    }
  }, [stageFilter, categoryFilter, searchQuery, selectedTaskId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleSelectTask = async (taskId: string) => {
    setSelectedTaskId(taskId);
    try {
      const detail = await fetchTaskDetail(taskId);
      setSelectedDetail(detail);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to load task details"
      );
    }
  };

  const handleQuickTransition = async (taskId: string, stage: TaskStage) => {
    try {
      setBannerError(null);
      await transitionTaskStage(taskId, {
        target_stage: stage,
        actor,
        reason: `Quick queue action: ${stage}`,
      });
      await loadWorkspace();
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to transition stage"
      );
    }
  };

  const stageCounts = tasks.reduce<Record<string, number>>((acc, item) => {
    acc[item.stage] = (acc[item.stage] || 0) + 1;
    return acc;
  }, {});

  return (
    <div style={{ minHeight: "100vh" }}>
      <header
        style={{
          background: "#161b22",
          color: "#ffffff",
          padding: "14px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 18 }}>
            Workflow &amp; Data Verification Tooling
          </h1>
          <div style={{ fontSize: 12, color: "#8b949e" }}>
            Draft -&gt; Automated Check -&gt; Peer Review -&gt; Approved | FastAPI +
            Node.js + PostgreSQL
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <label style={{ fontSize: 12, color: "#c9d1d9" }}>Operator ID:</label>
          <input
            type="text"
            value={actor}
            onChange={(e) => setActor(e.target.value)}
            style={{
              padding: "5px 8px",
              borderRadius: 4,
              border: "1px solid #30363d",
              background: "#0d1117",
              color: "#ffffff",
              fontSize: 12,
            }}
          />
        </div>
      </header>

      <div
        style={{
          background: "#ffffff",
          borderBottom: "1px solid #d0d7de",
          padding: "10px 24px",
          display: "flex",
          gap: 16,
          flexWrap: "wrap",
          fontSize: 12,
        }}
      >
        <span>
          <strong>DRAFT:</strong> {stageCounts.DRAFT || 0}
        </span>
        <span>
          <strong>AUTOMATED_CHECK:</strong> {stageCounts.AUTOMATED_CHECK || 0}
        </span>
        <span>
          <strong>PEER_REVIEW:</strong> {stageCounts.PEER_REVIEW || 0}
        </span>
        <span>
          <strong>APPROVED:</strong> {stageCounts.APPROVED || 0}
        </span>
        <span>
          <strong>REJECTED:</strong> {stageCounts.REJECTED || 0}
        </span>
      </div>

      {bannerError && (
        <div
          style={{
            margin: "16px 24px 0 24px",
            padding: "10px 14px",
            background: "#ffebe9",
            border: "1px solid #cf222e",
            color: "#a40e26",
            borderRadius: 6,
            fontSize: 13,
          }}
        >
          {bannerError}
        </div>
      )}

      <main
        style={{
          padding: 24,
          display: "grid",
          gridTemplateColumns: "340px minmax(0, 1fr) 320px",
          gap: 20,
          alignItems: "start",
        }}
      >
        <div>
          <TaskCreatorForm
            actor={actor}
            onTaskCreated={() => {
              void loadWorkspace();
            }}
          />
          <BatchUploader
            actor={actor}
            onBatchCompleted={() => {
              void loadWorkspace();
            }}
          />
        </div>

        <div>
          <ReviewQueue
            tasks={tasks}
            selectedTaskId={selectedTaskId}
            stageFilter={stageFilter}
            categoryFilter={categoryFilter}
            searchQuery={searchQuery}
            onStageFilterChange={setStageFilter}
            onCategoryFilterChange={setCategoryFilter}
            onSearchQueryChange={setSearchQuery}
            onSelectTask={(id) => void handleSelectTask(id)}
            onQuickTransition={handleQuickTransition}
          />

          <TaskInspectorModal
            detail={selectedDetail}
            actor={actor}
            onClose={() => {
              setSelectedTaskId(null);
              setSelectedDetail(null);
            }}
            onTaskUpdated={loadWorkspace}
          />
        </div>

        <AuditTrailPanel logs={auditLogs} onRefresh={loadWorkspace} />
      </main>
    </div>
  );
}

export default App;