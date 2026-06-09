import fs from "fs/promises";
import type { PdfPage } from "../chunking/types";
import type { ParsedDocument } from "./types";

async function extractPagesWithPdfJs(buffer: Buffer): Promise<{
  pages: PdfPage[];
  pageCount: number;
  info: Record<string, unknown>;
}> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { getDocument } = pdfjs;

  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdf = await loadingTask.promise;
  const pages: PdfPage[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();

    const text = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    pages.push({ pageNumber, text });
  }

  let info: Record<string, unknown> = {};
  try {
    const metadata = await pdf.getMetadata();
    info = (metadata.info as Record<string, unknown> | undefined) ?? {};
  } catch {
    info = {};
  }

  return {
    pages,
    pageCount: pdf.numPages,
    info,
  };
}

export async function parsePdf(
  filePath: string,
  fileName: string,
): Promise<ParsedDocument> {
  const buffer = await fs.readFile(filePath);

  try {
    const extracted = await extractPagesWithPdfJs(buffer);
    const text = extracted.pages.map((p) => p.text).filter(Boolean).join("\n\n");

    return {
      text,
      pages: extracted.pages,
      metadata: {
        fileName,
        format: "pdf",
        pageCount: extracted.pageCount,
        pageChunking: true,
        info: extracted.info,
      },
    };
  } catch {
    const pdfParse = (await import("pdf-parse")).default;
    const result = await pdfParse(buffer);

    return {
      text: result.text,
      metadata: {
        fileName,
        format: "pdf",
        pageCount: result.numpages,
        pageChunking: false,
        info: result.info ?? {},
      },
    };
  }
}
