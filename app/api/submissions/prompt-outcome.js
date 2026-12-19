// @ts-check

/** @typedef {"projectSummary" | "workingCode"} Section */
/**
 * @typedef {{
 *   ok: true, projectName: string | null, projectSummary: string, workingCode: string
 * } | { ok: false, errors: string[] }} PromptOutcome
 */

const sectionLabels = { projectSummary: "Project summary", workingCode: "Working code" };

/** @param {string} line @returns {Section | undefined} */
function headingSection(line) {
  if (/^(?: {4}|\t)/.test(line)) return;
  const title = line.trim()
    .replace(/^#{1,6}\s*/, "").replace(/\s+#+$/, "")
    .replace(/[*_`]/g, "")
    .replace(/^(?:section\s+)?\(?\d+(?:\.\d+)*(?:[.):\-]\s*|\s+)/i, "")
    .replace(/\s*:\s*$/, "").trim().replace(/\s+/gu, " ").toLowerCase();
  if (title === "project summary") return "projectSummary";
  if (title === "working code") return "workingCode";
}

/** @param {string} line */
function labeledProjectName(line) {
  const match = /^(?:[-+*]\s+)?[*_]{0,2}project\s+name\s*(?:[*_]{1,2}\s*:|:[*_]{0,2})\s*(.+)$/i.exec(line.trim());
  if (!match) return;
  const name = match[1].trim().replace(/^(\*\*|__|`)(.+)\1$/, "$2").trim();
  if (name.length <= 180 && !/^(?:unknown|n\/a|tbd|[-–—]+|[\[<{].*[\]}>])$/i.test(name)) return name;
}

/** @param {string} value @returns {PromptOutcome} */
export function parsePromptOutcome(value) {
  const lines = value.trim().replace(/\r\n?/g, "\n").split("\n");
  const wrapper = /^(\x60{3,}|~{3,})(?:\s*(?:markdown|md))?\s*$/i.exec(lines[0]);
  if (wrapper && lines.length > 1 && lines.at(-1)?.trim() === wrapper[1]) {
    lines.pop();
    lines.shift();
  }

  /** @type {Record<Section, string[] | undefined>} */
  const bodies = { projectSummary: undefined, workingCode: undefined };
  const names = new Set();
  /** @type {Section | undefined} */
  let section;
  /** @type {string | undefined} */
  let fence;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
    } else if (!fence) {
      const heading = headingSection(line);
      if (heading) {
        section = heading;
        bodies[section] ??= [];
        if (/^\s*(?:={2,}|-{2,})\s*$/.test(lines[index + 1] ?? "")) index += 1;
        continue;
      }
      if (section === "projectSummary") {
        const name = labeledProjectName(line);
        if (name) names.add(name);
      }
    }
    if (section) bodies[section]?.push(line);
  }

  const errors = [];
  for (const section of /** @type {Section[]} */ (["projectSummary", "workingCode"])) {
    const label = sectionLabels[section];
    const body = bodies[section];
    if (!body) errors.push(`Add a “${label}” heading.`);
    else if (!body.join("\n").replace(/[\s#*_`~:>=|\-]/g, "")) errors.push(`Add content under “${label}”.`);
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    projectName: names.size === 1 ? [...names][0] : null,
    projectSummary: bodies.projectSummary?.join("\n").trim() ?? "",
    workingCode: bodies.workingCode?.join("\n").trim() ?? "",
  };
}
