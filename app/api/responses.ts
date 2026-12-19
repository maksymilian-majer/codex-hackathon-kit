export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function isCrossOriginMutation(request: Request): boolean {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  return site === "cross-site" || site === "same-site" ||
    (origin !== null && origin !== new URL(request.url).origin);
}

export async function readMutationJson(request: Request, byteLimit: number): Promise<
  { body: unknown; error?: never } | { error: Response; body?: never }
> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return { error: json({ error: "Send the request as JSON." }, 415) };
  }
  const tooLarge = () => ({ error: json({ error: "The request is too large." }, 413) });
  if (Number(request.headers.get("content-length")) > byteLimit) return tooLarge();

  const reader = request.body?.getReader();
  if (!reader) return { error: json({ error: "Invalid JSON request." }, 400) };
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let raw = "";
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      bytes += chunk.value.byteLength;
      if (bytes > byteLimit) {
        await reader.cancel();
        return tooLarge();
      }
      raw += decoder.decode(chunk.value, { stream: true });
    }
    return { body: JSON.parse(raw + decoder.decode()) };
  } catch {
    return { error: json({ error: "Invalid JSON request." }, 400) };
  } finally {
    reader.releaseLock();
  }
}
