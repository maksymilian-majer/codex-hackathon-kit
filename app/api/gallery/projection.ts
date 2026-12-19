export type GalleryProject = {
  name: string;
  teamNames: string[];
  description: string;
  demoUrl: string | null;
};

export type GalleryWinner = { project: string; place?: number; demoUrl: string | null };

const excludedDemoHosts = [
  "github.com", "githubusercontent.com", "gitlab.com", "bitbucket.org", "codeberg.org", "git.sr.ht", "dev.azure.com",
  "chatgpt.com", "chat.openai.com", "codex.openai.com", "platform.openai.com", "claude.ai", "gemini.google.com",
];
const emailAddress = /[^\s<>()\[\]{},";]+@(?:[a-z\d-]+\.)+[a-z\d-]{2,}/i;
const emailAddresses = new RegExp(emailAddress, "gi");

function publicText(value: unknown): string {
  if (typeof value !== "string") return "";

  return value.normalize("NFKC")
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, "")
    .replace(/(?:&commat;|&#0*64;|&#x0*40;|%40)/gi, "@")
    .replace(/(?:&period;|&#0*46;|&#x0*2e;|%2e)/gi, ".")
    .replace(/(?:&nbsp;|&#0*160;)/gi, " ")
    .replace(/<[^<>]*>/g, (tag) => /[:@]/.test(tag) ? " " : "")
    .replace(/^\s*\[[^\]\n]+\]:[^\n]*$/gm, " ")
    .replace(/^\s*(?:contacts?|e-?mail|phone|mobile|whatsapp|telegram|address)\s*:[^\n]*$/gim, " ")
    .replace(/!?\[([^\]\n]*)\]\s*(?:\([^\n)]*\)|\[[^\]\n]*\])/g, "$1")
    .replace(emailAddresses, " ")
    .replace(/[\w.+-]+\s*(?:\(at\)|\[at\])\s*[\w-]+(?:\s*(?:\.|\(dot\)|\[dot\])\s*[\w-]+)+/gi, " ")
    .replace(/(?:\b[a-z][a-z\d+.-]*:\/\/|\b(?:mailto|tel):|\bwww\.)[^\s<>"]+/gi, " ")
    .replace(/\b(?:[a-z\d-]+\.)+[a-z]{2,}(?:\/[^\s<>()\[\]{},";]*)?/gi, " ")
    .replace(/(?<![\w@])@[a-z\d_][a-z\d_.-]*/gi, " ")
    .replace(/(?<!\w)\+?\(?\d(?:[ \t().-]*\d){6,14}(?:\s*(?:ext\.?|x)\s*\d+)?(?!\w)/gi, " ")
    .replace(/\b\d{1,6}\s+(?:[a-z\d'-]+\s+){1,5}(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|lane|ln|court)\b\.?/gi, " ")
    .replace(/^\s*(?:#{1,6}|>|[-+*])\s+/gm, "")
    .replace(/\*\*|__|`{1,3}/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .trim()
    .replace(/^[\s,;:.-]+|[\s,;:-]+$/g, "");
}

function briefDescription(problem: unknown): string {
  const text = publicText(problem);
  if (!text) return "No project description provided.";
  const characters = Array.from(text);
  if (characters.length <= 280) return text;
  const prefix = characters.slice(0, 279).join("");
  const shortened = prefix.replace(/\s+\S*$/, "");
  return `${shortened || prefix}…`;
}

function publicDemoUrl(value: unknown, repo: unknown): string | null {
  if (typeof value !== "string") return null;
  const candidate = value.trim();
  const authority = /^https:\/\/([^/?#\s\\]+)/i.exec(candidate)?.[1];
  if (!authority || candidate.length > 2048 || authority.includes("@") || /[\s\\]/u.test(candidate)) return null;

  try {
    const url = new URL(candidate);
    const host = url.hostname.replace(/\.$/, "");
    const path = decodeURIComponent(url.pathname);
    if (!host.includes(".") || /^(?:\[|\d+\.\d+\.\d+\.\d+$)/.test(host) ||
        /\.(?:localhost|local|internal|test)$/.test(host) || url.username || url.password ||
        excludedDemoHosts.some((domain) => host === domain || host.endsWith(`.${domain}`)) ||
        /\.git(?:\/|$)/i.test(path)) return null;
    const privateParameter = /^(?:[a-z]+.?token|token|key|api.?key|password|secret|signature|auth|session|jwt|x-amz-.+|x-goog-.+|e.?mail(?:.?address)?|phone(?:.?number)?|mobile|contact)$/i;
    const fragment = new URLSearchParams(url.hash.slice(1));
    if ([...url.searchParams.keys(), ...fragment.keys()].some((key) => privateParameter.test(key)) ||
        [path, decodeURIComponent(url.hash), ...url.searchParams.values()].some((part) => emailAddress.test(part))) return null;

    if (typeof repo === "string" && repo.trim()) {
      try {
        const artifact = new URL(repo);
        if (url.hostname === artifact.hostname && url.pathname === artifact.pathname) return null;
      } catch {
        // An invalid historical artifact URL has no comparable destination.
      }
    }
    return url.href;
  } catch {
    return null;
  }
}

export function projectForGallery(entry: {
  project?: unknown;
  members?: unknown;
  problem?: unknown;
  demo?: unknown;
  repo?: unknown;
}): GalleryProject {
  return {
    name: galleryProjectName(entry.project),
    teamNames: Array.isArray(entry.members) ? entry.members.map(publicText).filter(Boolean) : [],
    description: briefDescription(entry.problem),
    demoUrl: publicDemoUrl(entry.demo, entry.repo),
  };
}

export function galleryProjectName(value: unknown): string {
  return publicText(value) || "Hackathon project";
}

export function winnersForGallery(
  entries: { id: string; project?: unknown; demo?: unknown; repo?: unknown }[],
  ids: string[],
  ranked: boolean,
): GalleryWinner[] {
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  return ids.flatMap((id, index) => {
    const entry = entriesById.get(id);
    if (!entry) return [];
    entriesById.delete(id);
    const winner = { project: galleryProjectName(entry.project), demoUrl: publicDemoUrl(entry.demo, entry.repo) };
    return ranked ? [{ ...winner, place: index + 1 }] : [winner];
  });
}
