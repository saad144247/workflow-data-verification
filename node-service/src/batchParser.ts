import { parse } from "csv-parse/sync";

export interface ParsedTaskItem {
  title: string;
  category: string;
  payload: Record<string, unknown>;
}

const VALID_CATEGORIES = new Set([
  "financial_record",
  "medical_annotation",
  "logistics_manifest",
  "entity_extraction",
  "general_record",
]);

function normalizeCategory(raw: unknown): string {
  if (typeof raw === "string" && VALID_CATEGORIES.has(raw.trim())) {
    return raw.trim();
  }
  return "general_record";
}

function parseJsonObjectSafe(raw: unknown): Record<string, unknown> {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === "string" && raw.trim().length > 0) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return { raw_payload: raw };
    }
  }
  return {};
}

export function parseJsonBatch(content: unknown): ParsedTaskItem[] {
  const records = Array.isArray(content)
    ? content
    : typeof content === "string"
      ? JSON.parse(content)
      : null;

  if (!Array.isArray(records) || records.length === 0) {
    throw new Error("JSON batch must be a non-empty array of task objects.");
  }

  return records.map((item, idx) => {
    if (typeof item !== "object" || item === null) {
      throw new Error(`Item at index ${idx} must be an object.`);
    }
    const obj = item as Record<string, unknown>;
    const title =
      typeof obj.title === "string" && obj.title.trim().length >= 3
        ? obj.title.trim()
        : `Batch Task #${idx + 1}`;
    const category = normalizeCategory(obj.category);
    const payload =
      typeof obj.payload === "object" && obj.payload !== null
        ? (obj.payload as Record<string, unknown>)
        : Object.fromEntries(
            Object.entries(obj).filter(([k]) => k !== "title" && k !== "category")
          );

    return { title, category, payload };
  });
}

export function parseCsvBatch(csvText: string): ParsedTaskItem[] {
  if (typeof csvText !== "string" || !csvText.trim()) {
    throw new Error("CSV content cannot be empty.");
  }

  const rows = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("CSV batch contains no data rows.");
  }

  return rows.map((row, idx) => {
    const title =
      row.title && row.title.trim().length >= 3
        ? row.title.trim()
        : `CSV Imported Task #${idx + 1}`;
    const category = normalizeCategory(row.category);

    let payload: Record<string, unknown> = {};
    if (row.payload) {
      payload = parseJsonObjectSafe(row.payload);
    } else {
      for (const [key, val] of Object.entries(row)) {
        if (key === "title" || key === "category") continue;
        if (val === "") continue;
        if (val === "true") {
          payload[key] = true;
        } else if (val === "false") {
          payload[key] = false;
        } else if (!Number.isNaN(Number(val)) && val.trim() !== "") {
          payload[key] = Number(val);
        } else {
          payload[key] = val;
        }
      }
    }

    return { title, category, payload };
  });
}