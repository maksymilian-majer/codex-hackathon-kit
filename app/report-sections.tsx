import { useMemo } from "react";
import { parsePromptOutcome } from "./api/submissions/prompt-outcome";
import { ReviewText } from "./review-links";

const columns = ["Area", "Evidence", "Finding"];

function markdownCells(line: string): string[] {
  const cells = line.trim().split(/(?<!\\)\|/);
  if (!cells[0]?.trim()) cells.shift();
  if (!cells.at(-1)?.trim()) cells.pop();
  return cells.map((cell) => cell.trim().replaceAll("\\|", "|"));
}

function workingCodeTable(value: string) {
  const lines = value.split(/\r?\n/);
  const start = lines.findIndex((line) => {
    const cells = markdownCells(line);
    return cells.length === columns.length &&
      cells.every((cell, index) => cell.toLowerCase() === columns[index].toLowerCase());
  });
  if (start < 0 || !lines[start + 1]) return null;

  const dividers = markdownCells(lines[start + 1]);
  if (dividers.length !== columns.length || !dividers.every((cell) => /^:?-{3,}:?$/.test(cell))) return null;

  const rows: string[][] = [];
  let end = start + 2;
  for (; end < lines.length && lines[end].includes("|"); end++) {
    const cells = markdownCells(lines[end]);
    if (cells.length !== columns.length) return null;
    rows.push(cells);
  }
  if (!rows.length) return null;

  return { before: lines.slice(0, start).join("\n").trim(), rows, after: lines.slice(end).join("\n").trim() };
}

function WorkingCode({ value, placeholder }: { value: string; placeholder?: boolean }) {
  const table = useMemo(() => workingCodeTable(value), [value]);
  if (!table) return <p className="report-text"><ReviewText value={value} placeholder={placeholder} /></p>;

  return (
    <>
      {table.before && <p className="report-text"><ReviewText value={table.before} placeholder={placeholder} /></p>}
      <table className="report-table" role="table" aria-label="Working code evidence">
        <thead role="rowgroup">
          <tr role="row">{columns.map((column) => <th key={column} scope="col" role="columnheader">{column}</th>)}</tr>
        </thead>
        <tbody role="rowgroup">
          {table.rows.map((row, index) => (
            <tr key={index} role="row">{row.map((cell, column) => (
              <td key={columns[column]} role="cell">
                <span className="report-cell-label" aria-hidden="true">{columns[column]}</span>
                <ReviewText value={cell} placeholder={placeholder} />
              </td>
            ))}</tr>
          ))}
        </tbody>
      </table>
      {table.after && <p className="report-text"><ReviewText value={table.after} placeholder={placeholder} /></p>}
    </>
  );
}

export function ReportSections({ projectSummary, workingCode, placeholder }: {
  projectSummary: string;
  workingCode: string;
  placeholder?: boolean;
}) {
  return (
    <div className="report-sections">
      <section>
        <h4>Project summary</h4>
        <p className="report-text"><ReviewText value={projectSummary} placeholder={placeholder} /></p>
      </section>
      <section>
        <h4>Working code</h4>
        <WorkingCode value={workingCode} placeholder={placeholder} />
      </section>
    </div>
  );
}

export function ReviewReport({ value, placeholder }: { value: string; placeholder?: boolean }) {
  const report = useMemo(() => parsePromptOutcome(value), [value]);
  return report.ok
    ? <ReportSections projectSummary={report.projectSummary} workingCode={report.workingCode} placeholder={placeholder} />
    : <p className="report-text"><ReviewText value={value} placeholder={placeholder} /></p>;
}
