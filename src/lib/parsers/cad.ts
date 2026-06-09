import fs from "fs/promises";
import type { ParsedDocument } from "./types";

function parseStlAscii(content: string): Record<string, unknown> {
  const facetMatches = content.match(/facet normal/gi) ?? [];
  const vertexMatches = content.match(/vertex\s+[-\d.eE+]+\s+[-\d.eE+]+\s+[-\d.eE+]+/g) ?? [];

  const vertices: Array<[number, number, number]> = [];
  for (const match of vertexMatches) {
    const parts = match.replace(/vertex\s+/i, "").trim().split(/\s+/).map(Number);
    if (parts.length === 3) vertices.push([parts[0], parts[1], parts[2]]);
  }

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (const [x, y, z] of vertices) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }

  return {
    format: "stl",
    encoding: "ascii",
    facetCount: facetMatches.length,
    vertexCount: vertexMatches.length,
    boundingBox:
      vertices.length > 0
        ? { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] }
        : null,
  };
}

function parseStlBinary(buffer: Buffer): Record<string, unknown> {
  if (buffer.length < 84) {
    return { format: "stl", encoding: "binary", error: "file too small" };
  }

  const triangleCount = buffer.readUInt32LE(80);
  const expectedSize = 84 + triangleCount * 50;
  const vertexCount = triangleCount * 3;

  return {
    format: "stl",
    encoding: "binary",
    triangleCount,
    vertexCount,
    fileSizeBytes: buffer.length,
    sizeValid: buffer.length >= expectedSize,
  };
}

function extractStepEntities(content: string): Record<string, unknown> {
  const entityTypes = new Map<string, number>();
  const entityRegex = /#(\d+)\s*=\s*([A-Z0-9_]+)\s*\(/g;
  let match: RegExpExecArray | null;

  while ((match = entityRegex.exec(content)) !== null) {
    const type = match[2];
    entityTypes.set(type, (entityTypes.get(type) ?? 0) + 1);
  }

  const topEntities = [...entityTypes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([type, count]) => ({ type, count }));

  const productMatches = content.match(/PRODUCT\s*\(/gi) ?? [];
  const shapeMatches = content.match(/MANIFOLD_SOLID_BREP|ADVANCED_BREP_SHAPE_REPRESENTATION/gi) ?? [];

  return {
    format: "step",
    entityTypeCount: entityTypes.size,
    topEntities,
    productCount: productMatches.length,
    solidRepresentationCount: shapeMatches.length,
    lineCount: content.split(/\r?\n/).length,
  };
}

function parseDwg(buffer: Buffer, fileName: string): Record<string, unknown> {
  const versionMap: Record<string, string> = {
    AC1012: "AutoCAD R13",
    AC1014: "AutoCAD R14",
    AC1015: "AutoCAD 2000",
    AC1018: "AutoCAD 2004",
    AC1021: "AutoCAD 2007",
    AC1024: "AutoCAD 2010",
    AC1027: "AutoCAD 2013",
    AC1032: "AutoCAD 2018+",
  };

  const header = buffer.subarray(0, 6).toString("ascii");
  const version = versionMap[header] ?? "Unknown DWG version";

  return {
    format: "dwg",
    fileName,
    detectedVersion: header,
    versionLabel: version,
    fileSizeBytes: buffer.length,
    note: "DWG geometry is binary; metadata summary embedded for search.",
  };
}

export async function parseCadFile(
  filePath: string,
  fileName: string,
  category: "stl" | "step" | "dwg",
): Promise<ParsedDocument> {
  const buffer = await fs.readFile(filePath);

  let cadMetadata: Record<string, unknown>;

  if (category === "stl") {
    const header = buffer.subarray(0, 80).toString("ascii");
    const isAscii = header.toLowerCase().startsWith("solid");
    cadMetadata = isAscii
      ? parseStlAscii(buffer.toString("utf-8"))
      : parseStlBinary(buffer);
  } else if (category === "step") {
    cadMetadata = extractStepEntities(buffer.toString("utf-8"));
    const preview = buffer.toString("utf-8").slice(0, 4000);
    return {
      text: [
        `STEP CAD model: ${fileName}`,
        `Metadata: ${JSON.stringify(cadMetadata, null, 2)}`,
        "Content preview:",
        preview,
      ].join("\n\n"),
      metadata: { fileName, ...cadMetadata },
    };
  } else {
    cadMetadata = parseDwg(buffer, fileName);
  }

  return {
    text: [
      `${category.toUpperCase()} CAD model: ${fileName}`,
      `Metadata: ${JSON.stringify(cadMetadata, null, 2)}`,
    ].join("\n\n"),
    metadata: { fileName, ...cadMetadata },
  };
}
