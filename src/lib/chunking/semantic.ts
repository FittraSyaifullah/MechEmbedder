import { randomUUID } from "crypto";

export type SemanticUnit = {
  id: string;
  title: string | null;
  content: string;
  metadata: Record<string, unknown>;
};

const MARKDOWN_HEADING = /^(#{1,6})\s+(.+)$/;
const NUMBERED_HEADING = /^(\d+(?:\.\d+)*[.)])\s+(.+)$/;
const MIN_UNIT_CHARS = 400;
const MAX_UNIT_CHARS = 8000;

type SectionBlock = {
  title: string | null;
  lines: string[];
};

function isHeading(line: string): { title: string } | null {
  const trimmed = line.trim();
  const markdown = trimmed.match(MARKDOWN_HEADING);
  if (markdown) return { title: markdown[2].trim() };

  const numbered = trimmed.match(NUMBERED_HEADING);
  if (numbered) return { title: `${numbered[1]} ${numbered[2]}`.trim() };

  if (
    trimmed.length > 0 &&
    trimmed.length < 120 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-Z]/.test(trimmed)
  ) {
    return { title: trimmed };
  }

  return null;
}

function splitByHeadings(text: string): SectionBlock[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const sections: SectionBlock[] = [];
  let current: SectionBlock = { title: null, lines: [] };

  for (const line of lines) {
    const heading = isHeading(line);
    if (heading && current.lines.length > 0) {
      sections.push(current);
      current = { title: heading.title, lines: [] };
      continue;
    }

    if (heading && current.lines.length === 0) {
      current.title = heading.title;
      continue;
    }

    current.lines.push(line);
  }

  if (current.lines.length > 0 || current.title) {
    sections.push(current);
  }

  return sections;
}

function splitByParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function mergeParagraphGroups(paragraphs: string[]): string[] {
  const units: string[] = [];
  let buffer = "";

  for (const paragraph of paragraphs) {
    const candidate = buffer ? `${buffer}\n\n${paragraph}` : paragraph;

    if (candidate.length > MAX_UNIT_CHARS) {
      if (buffer) units.push(buffer);
      if (paragraph.length > MAX_UNIT_CHARS) {
        units.push(paragraph);
        buffer = "";
      } else {
        buffer = paragraph;
      }
      continue;
    }

    if (candidate.length < MIN_UNIT_CHARS) {
      buffer = candidate;
      continue;
    }

    if (buffer) units.push(buffer);
    units.push(paragraph);
    buffer = "";
  }

  if (buffer) {
    if (units.length > 0 && buffer.length < MIN_UNIT_CHARS) {
      units[units.length - 1] = `${units[units.length - 1]}\n\n${buffer}`;
    } else {
      units.push(buffer);
    }
  }

  return units;
}

export function splitIntoSemanticUnits(
  text: string,
  baseMetadata: Record<string, unknown> = {},
): SemanticUnit[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const headingSections = splitByHeadings(normalized);
  const hasStructure = headingSections.some(
    (section) => section.title || headingSections.length > 1,
  );

  if (hasStructure) {
    const units: SemanticUnit[] = [];

    for (const section of headingSections) {
      const content = section.lines.join("\n").trim();
      if (!content && !section.title) continue;

      const body = content || section.title || "";
      if (!body) continue;

      units.push({
        id: randomUUID(),
        title: section.title,
        content: body,
        metadata: {
          ...baseMetadata,
          sectionTitle: section.title,
          semanticUnit: true,
        },
      });
    }

    return units;
  }

  const paragraphUnits = mergeParagraphGroups(splitByParagraphs(normalized));
  return paragraphUnits.map((content) => ({
    id: randomUUID(),
    title: null,
    content,
    metadata: {
      ...baseMetadata,
      semanticUnit: true,
    },
  }));
}
