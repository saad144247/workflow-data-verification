import { Router, Request, Response } from "express";
import { pool } from "./db";
import { parseCsvBatch, parseJsonBatch, ParsedTaskItem } from "./batchParser";

export const batchRouter = Router();

const FASTAPI_INTERNAL_URL =
  process.env.FASTAPI_INTERNAL_URL || "http://127.0.0.1:8000";

batchRouter.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "node-batch-service" });
});

batchRouter.post("/api/batch/upload", async (req: Request, res: Response) => {
  const { format, content, actor } = req.body as {
    format?: "csv" | "json";
    content?: unknown;
    actor?: string;
  };

  const operator =
    typeof actor === "string" && actor.trim().length > 0
      ? actor.trim()
      : "batch_uploader_node";

  let parsedItems: ParsedTaskItem[];
  try {
    if (format === "csv") {
      if (typeof content !== "string") {
        res.status(400).json({ error: "CSV upload requires 'content' as a string." });
        return;
      }
      parsedItems = parseCsvBatch(content);
    } else if (format === "json") {
      parsedItems = parseJsonBatch(content);
    } else {
      res.status(400).json({ error: "Unsupported format. Use 'csv' or 'json'." });
      return;
    }
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to parse batch payload.",
    });
    return;
  }

  const createdTasks: unknown[] = [];
  const ingestionErrors: { index: number; title: string; error: string }[] = [];

  for (let i = 0; i < parsedItems.length; i++) {
    const item = parsedItems[i];
    try {
      const response = await fetch(`${FASTAPI_INTERNAL_URL}/api/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          category: item.category,
          payload: item.payload,
          actor: operator,
          auto_validate: true,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        ingestionErrors.push({
          index: i,
          title: item.title,
          error: `Validation backend returned ${response.status}: ${errBody}`,
        });
        continue;
      }

      const created = await response.json();
      createdTasks.push(created);
    } catch (err) {
      ingestionErrors.push({
        index: i,
        title: item.title,
        error: err instanceof Error ? err.message : "Network error calling FastAPI",
      });
    }
  }

  // Record batch-level audit event directly in PostgreSQL
  await pool.query(
    `INSERT INTO audit_logs (task_id, actor, action, from_stage, to_stage, details)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      null,
      operator,
      "BATCH_UPLOAD_COMPLETED",
      null,
      "AUTOMATED_CHECK",
      JSON.stringify({
        format: format || "json",
        total_parsed: parsedItems.length,
        ingested_count: createdTasks.length,
        failed_count: ingestionErrors.length,
      }),
    ]
  );

  res.status(201).json({
    total_parsed: parsedItems.length,
    ingested_count: createdTasks.length,
    failed_count: ingestionErrors.length,
    tasks: createdTasks,
    errors: ingestionErrors,
  });
});