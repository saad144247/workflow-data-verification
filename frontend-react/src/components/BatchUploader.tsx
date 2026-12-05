import React, { useState } from "react";
import { uploadBatch } from "../api";
import { BatchUploadResponse } from "../types";

interface Props {
  actor: string;
  onBatchCompleted: (result: BatchUploadResponse) => void;
}

const SAMPLE_CSV = `title,category,record_id,amount,currency,confidence
Batch Invoice 1,financial_record,INV-701,500,USD,0.92
Batch Invoice 2,financial_record,INV-702,-10,INVALID,0.40`;

const SAMPLE_JSON = JSON.stringify(
  [
    {
      title: "JSON Shipment 1",
      category: "logistics_manifest",
      payload: {
        shipment_id: "SHP-101",
        weight_kg: 25.0,
        origin: "KHI",
        destination: "DOH",
        confidence: 0.95,
      },
    },
    {
      title: "JSON Medical Panel 2",
      category: "medical_annotation",
      payload: {
        patient_ref: "PT-901",
        panel_code: "CBC",
        confidence: 0.55,
        verified_by_clinician: false,
      },
    },
  ],
  null,
  2
);

export const BatchUploader: React.FC<Props> = ({
  actor,
  onBatchCompleted,
}) => {
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [content, setContent] = useState(SAMPLE_CSV);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summaryMsg, setSummaryMsg] = useState<string | null>(null);

  const handleFormatSwitch = (nextFormat: "csv" | "json") => {
    setFormat(nextFormat);
    setContent(nextFormat === "csv" ? SAMPLE_CSV : SAMPLE_JSON);
    setErrorMsg(null);
    setSummaryMsg(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setContent(reader.result);
        if (file.name.toLowerCase().endsWith(".json")) {
          setFormat("json");
        } else if (file.name.toLowerCase().endsWith(".csv")) {
          setFormat("csv");
        }
      }
    };
    reader.readAsText(file);
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSummaryMsg(null);
    setUploading(true);

    try {
      const result = await uploadBatch({ format, content, actor });
      setSummaryMsg(
        `Ingested ${result.ingested_count} of ${result.total_parsed} records (${result.failed_count} failed).`
      );
      onBatchCompleted(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Batch upload failed");
    } finally {
      setUploading(false);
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
      <h2 style={{ margin: "0 0 10px 0", fontSize: 16 }}>
        Batch Upload (CSV / JSON via Node.js)
      </h2>

      <form onSubmit={handleBatchSubmit}>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <button
            type="button"
            onClick={() => handleFormatSwitch("csv")}
            style={{
              flex: 1,
              padding: "6px 10px",
              borderRadius: 4,
              border: "1px solid #c5cdd6",
              background: format === "csv" ? "#1f2328" : "#f6f8fa",
              color: format === "csv" ? "#ffffff" : "#1f2328",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            CSV Batch
          </button>
          <button
            type="button"
            onClick={() => handleFormatSwitch("json")}
            style={{
              flex: 1,
              padding: "6px 10px",
              borderRadius: 4,
              border: "1px solid #c5cdd6",
              background: format === "json" ? "#1f2328" : "#f6f8fa",
              color: format === "json" ? "#ffffff" : "#1f2328",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            JSON Batch
          </button>
        </div>

        <div style={{ marginBottom: 10 }}>
          <input
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={handleFileChange}
            style={{ fontSize: 12 }}
          />
        </div>

        <textarea
          rows={6}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          style={{
            width: "100%",
            padding: 8,
            border: "1px solid #c5cdd6",
            borderRadius: 4,
            fontFamily: "monospace",
            fontSize: 12,
            marginBottom: 10,
          }}
        />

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

        {summaryMsg && (
          <div
            style={{
              background: "#dafbe1",
              border: "1px solid #1a7f37",
              color: "#116329",
              padding: "8px 10px",
              borderRadius: 4,
              fontSize: 12,
              marginBottom: 10,
            }}
          >
            {summaryMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={uploading}
          style={{
            width: "100%",
            padding: "9px 14px",
            background: "#1a7f37",
            color: "#ffffff",
            border: "none",
            borderRadius: 4,
            fontWeight: 600,
            cursor: uploading ? "not-allowed" : "pointer",
          }}
        >
          {uploading ? "Processing Batch..." : `Upload ${format.toUpperCase()} Batch`}
        </button>
      </form>
    </section>
  );
};