import { config } from "./config";
import { chunkSemanticUnit, chunkSemanticUnits } from "./chunking/parent-child";
import { splitIntoSemanticUnits } from "./chunking/semantic";
import { chunkText } from "./chunking/split";
import type { PdfPage, TextChunk } from "./chunking/types";

export type { TextChunk, PdfPage } from "./chunking/types";
export { chunkText };

function chunkWithSemanticStrategy(
  text: string,
  baseMetadata: Record<string, unknown>,
) {
  const units = splitIntoSemanticUnits(text, baseMetadata);
  if (units.length === 0) return [];
  return chunkSemanticUnits(units);
}

export function chunkPages(pages: PdfPage[]) {
  const chunks: TextChunk[] = [];

  for (const page of pages) {
    const pageText = page.text.replace(/\r\n/g, "\n").trim();
    if (!pageText) continue;

    const pageMetadata = {
      pageNumber: page.pageNumber,
      pageStart: page.pageNumber,
      pageEnd: page.pageNumber,
    };

    if (config.semanticChunking) {
      chunks.push(
        ...chunkSemanticUnit({
          id: `page-${page.pageNumber}`,
          title: `Page ${page.pageNumber}`,
          content: pageText,
          metadata: pageMetadata,
        }),
      );
      continue;
    }

    chunks.push(...chunkText(pageText, pageMetadata));
  }

  return chunks;
}

export function buildDocumentChunks(
  text: string,
  pages: PdfPage[] | undefined,
  usePageChunking: boolean,
) {
  if (usePageChunking && pages?.length) {
    const pageChunks = chunkPages(pages);
    if (pageChunks.length > 0) return pageChunks;
  }

  if (config.semanticChunking) {
    return chunkWithSemanticStrategy(text, { semanticChunking: true });
  }

  return chunkText(text);
}
