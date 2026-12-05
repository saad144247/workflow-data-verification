import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { batchRouter } from "./routes";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.text({ type: ["text/csv", "text/plain"], limit: "10mb" }));

app.use(batchRouter);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Node batch ingestion service listening on port ${PORT}`);
});