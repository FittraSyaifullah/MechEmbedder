import fs from "fs/promises";
import type { ParsedDocument } from "./types";

export async function parseTextFile(
  filePath: string,
  fileName: string,
  category: string,
): Promise<ParsedDocument> {
  const raw = await fs.readFile(filePath, "utf-8");

  if (category === "json") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return {
        text: JSON.stringify(parsed, null, 2),
        metadata: { fileName, format: "json" },
      };
    } catch {
      return {
        text: raw,
        metadata: { fileName, format: "json", parseError: true },
      };
    }
  }

  if (category === "csv") {
    const lines = raw.split(/\r?\n/).filter(Boolean);
    const header = lines[0] ?? "";
    const preview = lines.slice(0, 50).join("\n");
    return {
      text: `CSV file: ${fileName}\nColumns: ${header}\n\n${preview}`,
      metadata: {
        fileName,
        format: "csv",
        rowCount: Math.max(lines.length - 1, 0),
        columns: header.split(",").map((c) => c.trim()),
      },
    };
  }

  return {
    text: raw,
    metadata: { fileName, format: category },
  };
}
