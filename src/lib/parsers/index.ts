import { getMimeCategory } from "../file-types";
import { parseCadFile } from "./cad";
import { parsePdf } from "./pdf";
import { parseTextFile } from "./text";

export type { ParsedDocument, PdfPage } from "./types";

export async function parseFile(
  filePath: string,
  fileName: string,
) {
  const category = getMimeCategory(fileName);

  switch (category) {
    case "pdf":
      return parsePdf(filePath, fileName);
    case "csv":
    case "json":
    case "text":
      return parseTextFile(filePath, fileName, category);
    case "stl":
    case "step":
    case "dwg":
      return parseCadFile(filePath, fileName, category);
    default:
      throw new Error(`Unsupported file type: ${fileName}`);
  }
}
