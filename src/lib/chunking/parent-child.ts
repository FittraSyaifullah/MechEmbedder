import { config } from "../config";
import { chunkText } from "./split";
import type { TextChunk } from "./types";
import type { SemanticUnit } from "./semantic";

function truncateParentContent(content: string): string {
  if (content.length <= config.parentMaxLength) return content;
  return `${content.slice(0, config.parentMaxLength)}…`;
}

export function chunkSemanticUnit(unit: SemanticUnit): TextChunk[] {
  const parentContent = truncateParentContent(unit.content);
  const baseMetadata = {
    ...unit.metadata,
    parentId: unit.id,
    parentTitle: unit.title,
    parentContent,
    parentLength: unit.content.length,
  };

  const children = chunkText(
    unit.content,
    {},
    config.childChunkSize,
    config.childChunkOverlap,
  );

  if (children.length <= 1) {
    return [
      {
        content: unit.content,
        metadata: {
          ...baseMetadata,
          chunkRole: "standalone",
          childIndex: 0,
          childCount: 1,
        },
      },
    ];
  }

  return children.map((child, index) => ({
    content: child.content,
    metadata: {
      ...baseMetadata,
      chunkRole: "child",
      childIndex: index,
      childCount: children.length,
    },
  }));
}

export function chunkSemanticUnits(units: SemanticUnit[]): TextChunk[] {
  return units.flatMap((unit) => chunkSemanticUnit(unit));
}
