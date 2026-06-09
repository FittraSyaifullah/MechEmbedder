export type TextChunk = {
  content: string;
  metadata: Record<string, unknown>;
};

export type PdfPage = {
  pageNumber: number;
  text: string;
};
