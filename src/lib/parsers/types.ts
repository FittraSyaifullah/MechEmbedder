import type { PdfPage } from "../chunking/types";

export type { PdfPage };

export type ParsedDocument = {
  text: string;
  metadata: Record<string, unknown>;
  pages?: PdfPage[];
};
