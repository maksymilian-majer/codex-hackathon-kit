"use client";

import { createContext, useContext, useState } from "react";
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";
import { useJudging } from "./use-judging";

type Selection = { stage: string; ids: string[] } | null;

const JudgingContext = createContext<ReturnType<typeof useJudging> & {
  enabled: boolean;
  finalistSelection: Selection;
  setFinalistSelection: (selection: Selection) => void;
  winnerSelection: Selection;
  setWinnerSelection: (selection: Selection) => void;
} | null>(null);

export function JudgingProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const rating = useJudging(enabled);
  const [finalistSelection, setFinalistSelection] = useState<Selection>(null);
  const [winnerSelection, setWinnerSelection] = useState<Selection>(null);
  return (
    <JudgingContext value={{ ...rating, enabled, finalistSelection, setFinalistSelection, winnerSelection, setWinnerSelection }}>
      {children}
    </JudgingContext>
  );
}

export function useJudgingReview() {
  const context = useContext(JudgingContext);
  if (!context) throw new Error("JudgingProvider is required for review.");
  return context;
}

export function ReviewLink({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const context = useContext(JudgingContext);
  async function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (!context || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (await context.flush()) window.location.assign(href);
  }
  return <a {...props} href={href} onClick={navigate} />;
}
