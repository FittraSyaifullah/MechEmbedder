export const ACCEPTED_EXTENSIONS = [
  ".pdf",
  ".csv",
  ".json",
  ".txt",
  ".md",
  ".stl",
  ".step",
  ".stp",
  ".dwg",
] as const;

export type AcceptedExtension = (typeof ACCEPTED_EXTENSIONS)[number];

export function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot).toLowerCase();
}

export function isAcceptedFile(fileName: string): boolean {
  const ext = getFileExtension(fileName);
  return ACCEPTED_EXTENSIONS.includes(ext as AcceptedExtension);
}

export function getMimeCategory(fileName: string): string {
  const ext = getFileExtension(fileName);
  switch (ext) {
    case ".pdf":
      return "pdf";
    case ".csv":
      return "csv";
    case ".json":
      return "json";
    case ".txt":
    case ".md":
      return "text";
    case ".stl":
      return "stl";
    case ".step":
    case ".stp":
      return "step";
    case ".dwg":
      return "dwg";
    default:
      return "unknown";
  }
}
