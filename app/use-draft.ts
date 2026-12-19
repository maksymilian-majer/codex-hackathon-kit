"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parsePromptOutcome } from "./api/submissions/prompt-outcome";
import { maxLength } from "./api/submissions/validation";

export type FormFields = {
  project: string;
  members: string[];
  email: string;
  demo: string;
  repo: string;
  problem: string;
  impact: string;
  original: string;
  codex: string;
  live: string;
  additionalLinks: string;
  socialPosts: string;
  conversationUrl: string;
  promptOutcome: string;
};

type DraftResponse = { id?: string | null; draft?: Partial<FormFields> | null; version?: number };
type DraftStatus = "loading" | "ready" | "saving" | "saved" | "load-error" | "save-error" | "conflict";

export function withReportProjectName(values: FormFields): FormFields {
  if (values.project !== "" || !values.promptOutcome.trim()) return values;
  const report = parsePromptOutcome(values.promptOutcome);
  return report.ok && report.projectName && report.projectName.length <= maxLength.project
    ? { ...values, project: report.projectName } : values;
}

export function useDraft(email: string, preview: boolean) {
  const [initial] = useState<FormFields>(() => ({
    project: "", members: [""], email, demo: "", repo: "", problem: "", impact: "", original: "",
    codex: "", live: "", additionalLinks: "", socialPosts: "", conversationUrl: "", promptOutcome: "",
  }));
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState<DraftStatus>(preview ? "ready" : "loading");
  const [attempt, setAttempt] = useState(0);
  const current = useRef(initial);
  const saved = useRef(initial);
  const version = useRef<number | null>(null);
  const draftId = useRef<string | null>(null);
  const pending = useRef<Promise<void> | null>(null);
  const paused = useRef(false);
  const conflict = useRef(false);

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/draft", { cache: "no-store", signal: controller.signal });
        const result = await response.json() as DraftResponse;
        if (controller.signal.aborted) return;
        if (!response.ok || typeof result.version !== "number") {
          setStatus("load-error");
          return;
        }

        const fields = { ...initial, ...(result.draft ?? {}) };
        // A saved blank name can be an intentional clear.
        const restored = result.draft?.project === undefined ? withReportProjectName(fields) : fields;
        current.current = restored;
        saved.current = restored;
        version.current = result.version;
        draftId.current = result.id ?? null;
        setValues(restored);
        setStatus(result.draft ? "saved" : "ready");
      } catch {
        if (!controller.signal.aborted) setStatus("load-error");
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt, initial, preview]);

  const flush = useCallback(async (background = false) => {
    if (preview || paused.current || conflict.current || version.current === null) return;
    if (pending.current) {
      if (background) return;
      await pending.current;
    }
    if (paused.current || conflict.current || pending.current || current.current === saved.current) return;

    const snapshot = current.current;
    const body = JSON.stringify({ version: version.current, draft: snapshot });
    // Browsers cap pending keepalive bodies at 64 KiB.
    if (background && new Blob([body]).size > 64 * 1024) return;
    setStatus("saving");
    const save = async () => {
      try {
        const response = await fetch("/api/draft", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: background,
        });
        if (response.status === 409) {
          conflict.current = true;
          setStatus("conflict");
          return;
        }
        const result = await response.json() as DraftResponse;
        if (!response.ok || typeof result.version !== "number" || typeof result.id !== "string") {
          setStatus("save-error");
          return;
        }
        version.current = result.version;
        draftId.current = result.id;
        saved.current = snapshot;
        setStatus(current.current === snapshot ? "saved" : "ready");
      } catch {
        setStatus("save-error");
      }
    };
    const request = save();
    pending.current = request;
    await request;
    pending.current = null;
  }, [preview]);

  useEffect(() => {
    if (preview || version.current === null || values === saved.current) return;
    const timer = window.setTimeout(() => { void flush(); }, 500);
    return () => window.clearTimeout(timer);
  }, [flush, preview, values]);

  useEffect(() => {
    if (preview) return;
    const flushInBackground = () => { void flush(true); };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushInBackground();
    };
    window.addEventListener("pagehide", flushInBackground);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flushInBackground);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [flush, preview]);

  function updateValues(next: FormFields) {
    current.current = next;
    setValues(next);
    setStatus((previous) => previous === "saved" ? "ready" : previous);
  }

  async function pauseSaving(retryReceipt: boolean) {
    if (!draftId.current && !retryReceipt) await flush();
    paused.current = true;
    await pending.current;
    if ((conflict.current && !retryReceipt) || version.current === null || draftId.current === null) return null;
    return { draftId: draftId.current, draftVersion: version.current };
  }

  function resumeSaving() {
    paused.current = false;
    void flush();
  }

  function retry() {
    if (status === "load-error") {
      setStatus("loading");
      setAttempt((previous) => previous + 1);
    } else {
      void flush();
    }
  }

  return { values, updateValues, status, pauseSaving, resumeSaving, retry };
}
