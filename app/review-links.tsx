const urlToken = /\[([^\[\]\r\n]{1,2048})\]\((?:<(https?:\/\/[^\s<>]+)>|(https?:\/\/(?:[^\s<>()]|\([^()\s]*\))+))(?:[ \t]+(?:"[^"\r\n]*"|'[^'\r\n]*'))?\)|https?:\/\/[^\s<>"'`]+/gi;

export function webUrl(value: string, allowHttp = false) {
  if (!/^https?:\/\/[^/]/i.test(value) || /[\s\\\x00-\x1f\x7f]/u.test(value) || !URL.canParse(value)) return null;
  const url = new URL(value);
  return !url.username && !url.password &&
    (url.protocol === "https:" || (allowHttp && url.protocol === "http:")) ? url.href : null;
}

function endOfRawUrl(value: string) {
  const excess = {
    ")": (value.match(/\)/g)?.length ?? 0) - (value.match(/\(/g)?.length ?? 0),
    "]": (value.match(/\]/g)?.length ?? 0) - (value.match(/\[/g)?.length ?? 0),
    "}": (value.match(/\}/g)?.length ?? 0) - (value.match(/\{/g)?.length ?? 0),
  };
  let end = value.length;
  while (end > 0) {
    const character = value[end - 1];
    if (/[.,!?;:]/.test(character)) {
      end--;
    } else if ((character === ")" || character === "]" || character === "}") && excess[character] > 0) {
      excess[character]--;
      end--;
    } else {
      break;
    }
  }
  return end;
}

export function ArtifactLink({ value, label, http = false, placeholder = false }: {
  value?: string;
  label: string;
  http?: boolean;
  placeholder?: boolean;
}) {
  const href = value ? webUrl(value, http) : null;
  if (!href) return null;
  return <a className="artifact" href={href} target="_blank" rel="noopener noreferrer">{label}{placeholder && " (placeholder)"}</a>;
}

export function SubmittedLinks({ label, value, placeholder }: { label: string; value?: string; placeholder?: boolean }) {
  const links = value?.split(/\r?\n/).map((line) => line.trim()).filter((line) => webUrl(line, true));
  if (!links?.length) return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd><ul className="submitted-links">
        {links.map((link, index) => <li key={index}><ArtifactLink value={link} label={link} http placeholder={placeholder} /></li>)}
      </ul></dd>
    </div>
  );
}

export function ReviewText({ value, placeholder = false }: { value: string; placeholder?: boolean }) {
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const match of value.matchAll(urlToken)) {
    const [source, label, bracketed, markdown] = match;
    const start = match.index;
    const before = value[start - 1] ?? "";
    if (label ? before === "!" || before === "\\" : /[\w+.-]/.test(before)) continue;

    const rawEnd = label ? source.length : endOfRawUrl(source);
    const url = label ? bracketed ?? markdown : source.slice(0, rawEnd);
    const href = webUrl(url, true);
    if (!href) continue;

    parts.push(value.slice(cursor, start));
    parts.push(<a className="artifact review-inline-link" key={start} href={href} target="_blank" rel="noopener noreferrer">
      {label ?? url}{placeholder && " (placeholder)"}
    </a>);
    cursor = start + rawEnd;
  }
  parts.push(value.slice(cursor));
  return <>{parts}</>;
}
