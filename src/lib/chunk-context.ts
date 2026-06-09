type ChunkContextInput = {
  fileName: string;
  fileType: string;
  metadata: Record<string, unknown>;
  chunkIndex: number;
  totalChunks: number;
};

function formatValue(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).join(", ");
  }
  return JSON.stringify(value);
}

function addLine(lines: string[], label: string, value: unknown): void {
  const formatted = formatValue(value);
  if (formatted) lines.push(`${label}: ${formatted}`);
}

export function buildChunkContextPrefix(input: ChunkContextInput): string {
  const { fileName, fileType, metadata, chunkIndex, totalChunks } = input;
  const lines: string[] = [
    `Document: ${fileName}`,
    `Type: ${fileType}`,
  ];

  addLine(lines, "Format", metadata.format);
  addLine(lines, "Section", metadata.parentTitle ?? metadata.sectionTitle);
  addLine(lines, "Page", metadata.pageNumber ?? metadata.pageStart);
  if (
    metadata.pageEnd &&
    metadata.pageStart &&
    metadata.pageEnd !== metadata.pageStart
  ) {
    addLine(lines, "Page range", `${metadata.pageStart}-${metadata.pageEnd}`);
  }
  addLine(lines, "Pages", metadata.pageCount);
  addLine(lines, "Rows", metadata.rowCount);
  addLine(lines, "Columns", metadata.columns);

  if (metadata.info && typeof metadata.info === "object") {
    const info = metadata.info as Record<string, unknown>;
    addLine(lines, "Title", info.Title);
    addLine(lines, "Author", info.Author);
    addLine(lines, "Subject", info.Subject);
  }

  if (fileType === "stl" || fileType === "step" || fileType === "dwg") {
    addLine(lines, "CAD format", metadata.format ?? fileType);
    addLine(lines, "Facet count", metadata.facetCount);
    addLine(lines, "Triangle count", metadata.triangleCount);
    addLine(lines, "Entity types", metadata.entityTypeCount);
    addLine(lines, "Products", metadata.productCount);
    addLine(lines, "Version", metadata.versionLabel ?? metadata.detectedVersion);
    addLine(lines, "Bounding box", metadata.boundingBox);
  }

  lines.push(`Chunk: ${chunkIndex + 1} of ${totalChunks}`);
  lines.push("");

  return lines.join("\n");
}

export function buildEmbeddingText(contextPrefix: string, rawContent: string): string {
  return `${contextPrefix}${rawContent}`;
}
