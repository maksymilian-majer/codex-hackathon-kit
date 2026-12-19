export type WinnerSelection = string[] | { rankedIds: string[] };

export function readWinnerSelection(selection: WinnerSelection | null | undefined) {
  if (!selection || Array.isArray(selection)) return { ids: selection ?? [], ranked: false };
  return { ids: selection.rankedIds, ranked: true };
}
