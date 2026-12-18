import { HTMLElement, NodeType, parse, type Node } from "node-html-parser";
import type { Segment, Sense } from "../shared/types.ts";

/** Form/reading combinations Jitendex marks as usable answers. Outdated, irregular and old ones are not. */
const ACCEPTED_FORM_CLASSES = new Set(["form-pri", "form-valid", "form-rare"]);

const isElement = (node: Node): node is HTMLElement => node.nodeType === NodeType.ELEMENT_NODE;
const content = (node: Node, name: string) => isElement(node) && node.getAttribute("data-sc-content") === name;

/**
 * Pulls senses and alternative readings for `expression` out of Yomitan's Glossary field.
 * Prefers Jitendex entries when several dictionaries are present.
 */
export function parseGlossary(html: string, expression: string): { senses: Sense[]; readings: string[] } {
  const entries = parse(html).querySelectorAll("li[data-dictionary]");
  const jitendex = entries.filter((entry) => entry.getAttribute("data-dictionary")?.includes("Jitendex"));
  const used = jitendex.length > 0 ? jitendex : entries;

  return {
    senses: used.flatMap(parseSenses),
    readings: [...new Set(used.flatMap((entry) => parseFormReadings(entry, expression)))],
  };
}

function parseSenses(entry: HTMLElement): Sense[] {
  const groups = entry.querySelectorAll('[data-sc-content="sense-group"]');
  if (groups.length === 0) {
    const glosses = glossesIn(entry);
    return glosses.length > 0 ? [{ partsOfSpeech: [], glosses }] : [];
  }

  return groups.flatMap((group) => {
    const partsOfSpeech = group.childNodes
      .filter((node) => content(node, "part-of-speech-info"))
      .map((node) => node.text.trim());
    return group
      .querySelectorAll('[data-sc-content="sense"]')
      .map((sense) => ({ partsOfSpeech, glosses: glossesIn(sense) }))
      .filter((sense) => sense.glosses.length > 0);
  });
}

function glossesIn(element: HTMLElement): string[] {
  return element
    .querySelectorAll('ul[data-sc-content="glossary"]')
    .flatMap((list) => list.childNodes.filter(isElement))
    .map((item) => item.text.trim())
    .filter(Boolean);
}

/** Reads the forms table: header row = spellings, each other row = a reading with one cell per spelling. */
function parseFormReadings(entry: HTMLElement, expression: string): string[] {
  const table = entry.querySelector('[data-sc-content="forms"] table');
  if (!table) return [];

  const [header, ...rows] = table.querySelectorAll("tr");
  const spellings = header.querySelectorAll("th").map((th) => th.text.trim());
  const column = spellings.indexOf(expression);

  return rows
    .filter((row) => {
      const cells = row.querySelectorAll("th, td");
      const wanted = column >= 0 ? [cells[column]] : cells.slice(1);
      return wanted.some((cell) => cell && ACCEPTED_FORM_CLASSES.has(cell.getAttribute("data-sc-class") ?? ""));
    })
    // 《なまこ》 marks a special (gikun) reading; the brackets aren't part of it.
    .map((row) => row.querySelector("th")?.text.replace(/[《》]/g, "").trim() ?? "")
    .filter(Boolean);
}

/** Turns Anki's ruby/bold HTML into plain segments the client can render without innerHTML. */
export function toSegments(html: string): Segment[] {
  const segments: Segment[] = [];

  const push = (segment: Segment) => {
    const last = segments.at(-1);
    if (last && !last.ruby && !segment.ruby && !!last.highlight === !!segment.highlight) last.text += segment.text;
    else if (segment.text) segments.push(segment);
  };

  const walk = (node: Node, highlight: boolean) => {
    if (node.nodeType === NodeType.TEXT_NODE) return push({ text: node.text, highlight: highlight || undefined });
    if (!isElement(node)) return;

    const tag = node.rawTagName?.toLowerCase();
    if (tag === "br") return push({ text: "\n" });
    if (tag === "ruby") {
      let base = "";
      for (const child of node.childNodes) {
        const childTag = isElement(child) ? child.rawTagName?.toLowerCase() : undefined;
        if (childTag === "rt") {
          push({ text: base, ruby: child.text, highlight: highlight || undefined });
          base = "";
        } else if (childTag !== "rp") {
          base += child.text;
        }
      }
      return base && push({ text: base, highlight: highlight || undefined });
    }
    const highlighted = highlight || tag === "b" || content(node, "example-keyword");
    node.childNodes.forEach((child) => walk(child, highlighted));
  };

  parse(html).childNodes.forEach((node) => walk(node, false));
  return segments;
}

export function stripHtml(html: string): string {
  return parse(html).text.trim();
}
