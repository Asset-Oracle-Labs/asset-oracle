import type { SupportWealthLine } from "../../markets/marketApi";

/** The groups the boxes come in (owner, 26 Dec 2026: 25 people), in the backend's order; an older backend sends none. */
export function wealthGroups(lines: SupportWealthLine[]): Array<{ group: string; lines: SupportWealthLine[] }> {
  const groups: Array<{ group: string; lines: SupportWealthLine[] }> = [];
  for (const line of lines) {
    const group = line.group?.trim() || "People";
    const found = groups.find((item) => item.group === group);
    if (found) found.lines.push(line); else groups.push({ group, lines: [line] });
  }
  return groups;
}

/** How many of these people have a line typed in. */
export function filledCount(lines: SupportWealthLine[], drafts: Record<string, string>): number {
  return lines.filter((line) => (drafts[line.personKey] ?? "").trim() !== "").length;
}
