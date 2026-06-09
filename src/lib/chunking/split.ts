import { config } from "../config";
import type { TextChunk } from "./types";

export function chunkText(
  text: string,
  extraMetadata: Record<string, unknown> = {},
  chunkSize = config.chunkSize,
  chunkOverlap = config.chunkOverlap,
): TextChunk[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const chunks: TextChunk[] = [];
  let start = 0;

  while (start < normalized.length) {
    const end = Math.min(start + chunkSize, normalized.length);
    let sliceEnd = end;

    if (end < normalized.length) {
      const paragraphBreak = normalized.lastIndexOf("\n\n", end);
      const sentenceBreak = normalized.lastIndexOf(". ", end);
      const breakPoint = Math.max(paragraphBreak, sentenceBreak);
      if (breakPoint > start + chunkSize * 0.5) {
        sliceEnd = breakPoint + 1;
      }
    }

    const content = normalized.slice(start, sliceEnd).trim();
    if (content) {
      chunks.push({ content, metadata: { ...extraMetadata } });
    }

    if (sliceEnd >= normalized.length) break;
    start = Math.max(sliceEnd - chunkOverlap, start + 1);
  }

  return chunks;
}
