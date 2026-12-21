"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { hackathonConfig } from "@/hackathon.config";

export type Scores = (number | null)[];
export type ProjectScore = Scores | number;
type ScoreMap = Record<string, ProjectScore>;
export type { JudgeGroup as Group } from "@/hackathon.config";
import type { JudgeGroup as Group } from "@/hackathon.config";

export type JudgingState = {
  phase: "rehearsal" | "actual";
  round: 1 | 2;
  version: number;
  saveOrder: number;
  group: Group | null;
  canRate: boolean;
  canSubmit: boolean;
  eligibleIds: string[];
  activeGroups: Group[];
  finalistIds: string[] | null;
  scores: ScoreMap;
  finalized: boolean;
  submitted: number;
  total: number;
  complete: boolean;
  rankings: Record<Group, { id: string; score: number | null; judgeCount: number }[]> | null;
  confirmations?: Record<Group, { ids: string[]; confirmedByMe: boolean } | null>;
  suggestedFinalistIds?: string[];
  practiceWinnerIds: string[] | null;
  practiceWinnersRanked: boolean;
  canPublish: boolean;
};

type JudgingAction = { action: "submit" | "reset" } | { action: "confirm-finalists"; group: Group; ids: string[] }
  | { action: "select-practice-winners"; ids: string[]; ranked?: true };
const emptyScores: ScoreMap = {};

export function useJudging(enabled: boolean) {
  const [judging, setJudging] = useState<JudgingState | null>(null);
  const [scores, setScores] = useState<ScoreMap>(emptyScores);
  const [status, setStatus] = useState("");
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [actionError, setActionError] = useState("");
  const [working, setWorking] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const state = useRef<JudgingState | null>(null);
  const current = useRef<ScoreMap>(emptyScores);
  const saved = useRef<ScoreMap>(emptyScores);
  const pending = useRef<Promise<void> | null>(null);
  const pendingScores = useRef<ScoreMap | null>(null);
  const actionPending = useRef(false);
  const sequence = useRef(0);
  const order = useRef(0);

  const refresh = () => setAttempt((previous) => previous + 1);

  const accept = useCallback((result: JudgingState, localSave?: ScoreMap) => {
    const previous = state.current;
    const stageChanged = previous?.phase !== result.phase || previous.round !== result.round || previous.version !== result.version;
    if (!stageChanged && (result.saveOrder ?? 0) < (previous.saveOrder ?? 0)) return;
    order.current = stageChanged ? (result.saveOrder ?? 0) : Math.max(order.current, result.saveOrder ?? 0);
    state.current = result;
    setJudging(result);

    if (stageChanged || result.finalized || current.current === saved.current) {
      current.current = result.scores;
      saved.current = result.scores;
      setScores(result.scores);
      if (stageChanged || result.finalized) {
        setStatus("");
        setSaveError("");
      }
    } else if (localSave) {
      saved.current = localSave;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function load() {
      if (pending.current || actionPending.current) return;
      const request = ++sequence.current;
      try {
        const response = await fetch("/api/judging", { cache: "no-store", signal: controller.signal });
        const result = await response.json() as JudgingState & { error?: string };
        if (controller.signal.aborted || request !== sequence.current) return;
        if (!response.ok) {
          setLoadError(result.error || "Couldn’t load judging.");
          return;
        }
        accept(result);
        setLoadError("");
      } catch {
        if (!controller.signal.aborted && request === sequence.current) setLoadError("Couldn’t load judging.");
      }
    }
    void load();
    const timer = window.setInterval(() => { void load(); }, 5000);
    const restore = (event: PageTransitionEvent) => { if (event.persisted) void load(); };
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("pageshow", restore);
    };
  }, [accept, attempt, enabled]);

  const flush = useCallback(async (background = false) => {
    if (actionPending.current) return false;
    if (pending.current) {
      if (background && current.current === pendingScores.current) return false;
      if (!background) await pending.current;
    }
    const ballot = state.current;
    if (!ballot?.canRate || ballot.finalized || current.current === saved.current) return true;
    if (actionPending.current || (!background && pending.current)) return false;

    const snapshot = current.current;
    const { phase, round, version } = ballot;
    const saveOrder = order.current + 1;
    const body = JSON.stringify({ phase, round, version, action: "save", scores: snapshot, saveOrder });
    const keepalive = new Blob([body]).size <= 64 * 1024;
    if (background && !keepalive) return false;
    order.current = saveOrder;

    ++sequence.current;
    setStatus("Saving ratings…");
    setSaveError("");
    const obsolete = () => {
      const active = state.current;
      return !active || active.phase !== phase || active.round !== round || active.version !== version || saveOrder < order.current;
    };
    const write = async () => {
      try {
        const response = await fetch("/api/judging", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body, keepalive,
        });
        const result = await response.json() as JudgingState & { error?: string };
        if (obsolete()) return;
        if (!response.ok) {
          setStatus("");
          setSaveError(result.error || "Couldn’t save ratings. Try again.");
          if (response.status === 409) setAttempt((previous) => previous + 1);
          return;
        }
        accept(result, snapshot);
        setStatus(current.current === saved.current ? "Ratings saved" : "");
      } catch {
        if (obsolete()) return;
        setStatus("");
        setSaveError("Couldn’t save ratings. Try again.");
      }
    };
    const request = write();
    pending.current = request;
    pendingScores.current = snapshot;
    await request;
    if (pending.current === request) {
      pending.current = null;
      pendingScores.current = null;
    }
    return current.current === saved.current;
  }, [accept]);

  useEffect(() => {
    if (scores === saved.current) return;
    const timer = window.setTimeout(() => { void flush(); }, 500);
    return () => window.clearTimeout(timer);
  }, [flush, scores]);

  useEffect(() => {
    if (!enabled) return;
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
  }, [enabled, flush]);

  function rate(id: string, criterion: number, score: number) {
    const ballot = state.current;
    if (!ballot?.canRate || ballot.finalized || actionPending.current || !ballot.eligibleIds.includes(id)) return;
    const previous = current.current[id];
    let updated: ProjectScore = score;
    if (ballot.round === 1) {
      const criteria: Scores = Array.from({ length: hackathonConfig.criteria.length }, (_, index) =>
        Array.isArray(previous) ? previous[index] ?? null : null,
      );
      criteria[criterion] = score;
      updated = criteria;
    }
    current.current = { ...current.current, [id]: updated };
    setScores(current.current);
    setStatus("");
  }

  async function run(action: JudgingAction) {
    const initial = state.current;
    if (!initial || actionPending.current) return;
    actionPending.current = true;
    ++sequence.current;
    setWorking(true);
    setStatus("");
    setActionError("");
    try {
      await pending.current;
      const ballot = state.current;
      if (!ballot || initial.phase !== ballot.phase || initial.round !== ballot.round) return;
      const { phase, round, version } = ballot;
      const scorecard = action.action === "submit" ? { scores: current.current, saveOrder: ++order.current } : {};
      const response = await fetch("/api/judging", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase, round, version, ...action, ...scorecard }),
      });
      const result = await response.json() as JudgingState & { error?: string };
      if (!response.ok) {
        setActionError(result.error || "Couldn’t update judging. Try again.");
        if (response.status === 409) refresh();
        return;
      }
      accept(result);
      setLoadError("");
      setSaveError("");
      return result;
    } catch {
      setActionError("Couldn’t confirm the update. Check judging status and try again.");
      refresh();
    } finally {
      actionPending.current = false;
      setWorking(false);
    }
  }

  return { judging, scores, status, loadError, saveError, actionError, working, refresh, rate, run, flush };
}
