"use client";

import { hackathonConfig, judgingGroups } from "@/hackathon.config";
import { Fragment, useEffect, useRef, useState } from "react";
import { RatingStars } from "./rating-stars";
import { podiumLabels, WinnerPodium } from "./winner-podium";
import { ArtifactLink, ReviewText, SubmittedLinks } from "./review-links";
import { ReviewReport } from "./report-sections";
import { ReviewLink as Link, useJudgingReview } from "./judging-provider";
import { reviewFilter, reviewHref } from "./review-navigation";
import type { Group } from "./use-judging";

type Entry = {
  id: string;
  createdAt: string;
  project: string;
  members: string[];
  email?: string;
  demo: string;
  repo: string;
  problem: string;
  impact: string;
  original: string;
  codex: string;
  promptOutcome?: string;
  conversationUrl?: string;
  readiness?: string;
  testing?: string;
  data?: string;
  live?: string;
  additionalLinks?: string;
  socialPosts?: string;
  group: Group;
  practiceOnly?: boolean;
};

const answers = [
  ["problem", "Problem and workflow"],
  ["impact", "Impact"],
  ["original", "What’s original"],
  ["codex", "How the team used Codex"],
] as const;

const { criteria, finalistsPerGroup, timeZone, winnerCount } = hackathonConfig;
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone });

export function Review({
  organizer, screen, projectFilter, expandedProject,
}: {
  organizer: boolean;
  screen: "judging" | "results";
  projectFilter: Group | "all" | null;
  expandedProject?: string;
}) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const rating = useJudgingReview();
  const resultsScreen = screen === "results";
  const judging = rating.judging;
  const projectSet = judging?.eligibleIds.join(",");
  const phase = judging?.phase;
  const canPublish = organizer && judging?.complete === true && judging.canPublish;
  const [published, setPublished] = useState<string[] | null>(null);
  const [publishedRanked, setPublishedRanked] = useState(false);
  const [winnerError, setWinnerError] = useState("");
  const [winnerStatus, setWinnerStatus] = useState("");
  const [winnerAttempt, setWinnerAttempt] = useState(0);
  const [savingWinners, setSavingWinners] = useState(false);
  const winnerPending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/submissions", { cache: "no-store", signal: controller.signal });
        const result = await response.json() as { error?: string; entries?: Entry[] };
        if (controller.signal.aborted) return;
        if (!response.ok || !Array.isArray(result.entries)) {
          setError(result.error || "Couldn’t load submissions.");
          return;
        }
        setEntries(result.entries);
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Couldn’t load submissions. Check your connection and try again.");
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt, phase, projectSet]);

  useEffect(() => {
    if (!resultsScreen || !canPublish) return;
    const controller = new AbortController();
    async function loadWinners() {
      try {
        const response = await fetch("/api/winners", { cache: "no-store", signal: controller.signal });
        const result = await response.json() as { ids?: string[]; ranked?: boolean; error?: string };
        if (controller.signal.aborted) return;
        if (!response.ok || !Array.isArray(result.ids)) {
          setWinnerError(result.error || "Couldn’t load the published winners.");
          return;
        }
        setPublished(result.ids);
        setPublishedRanked(result.ranked === true);
      } catch {
        if (!controller.signal.aborted) setWinnerError("Couldn’t load the published winners. Try again.");
      }
    }
    void loadWinners();
    return () => controller.abort();
  }, [canPublish, resultsScreen, winnerAttempt]);

  const rankings = judging?.rankings ?? null;
  const practice = judging?.phase === "rehearsal";
  const finalRound = judging?.round === 2;
  const practiceWinnersStage = resultsScreen && organizer && practice && finalRound && judging.complete;
  const practiceWinnerIds = practiceWinnersStage ? judging.practiceWinnerIds ?? null : null;
  const choosingPracticeWinners = practiceWinnerIds !== null;
  const separatePracticeEntries = practice && !resultsScreen;
  const activeGroups = judging?.activeGroups ?? [];
  const standings = rankings ? Object.entries(rankings).flatMap(([group, projects]) =>
    projects.map((project) => ({ ...project, group }))) : [];
  const rankedIds = new Set(standings.map(({ id }) => id));
  const activeFinalistIds = new Set(judging?.finalistIds ?? []);
  const readyForFinalists = resultsScreen && organizer && judging?.round === 1 && judging.complete && rankings !== null && activeGroups.length > 0;
  const confirmations = judging?.confirmations;
  const pendingGroups = activeGroups.filter((group) => !confirmations?.[group]);
  const requestedGroup = selectedGroup ?? projectFilter;
  const finalistGroup = requestedGroup && activeGroups.includes(requestedGroup)
    ? requestedGroup
    : pendingGroups[0] ?? activeGroups[0] ?? judgingGroups[0];
  const filter = finalRound ? "all" : readyForFinalists ? finalistGroup
    : projectFilter ?? (resultsScreen ? "all" : judging?.group ?? "all");
  const projects = entries?.filter((entry) => {
    if (practice && !entry.practiceOnly && !organizer) return false;
    if (entry.id === expandedProject) return true;
    if (resultsScreen && finalRound) return activeFinalistIds.has(entry.id);
    if (resultsScreen && rankings) return rankedIds.has(entry.id);
    if (practice && !entry.practiceOnly) return true;
    return !finalRound || activeFinalistIds.has(entry.id);
  });
  const groupEntries = projects?.filter((entry) => entry.id === expandedProject || filter === "all" || entry.group === filter);
  const visibleEntries = separatePracticeEntries && groupEntries
    ? [...groupEntries.filter((entry) => entry.practiceOnly), ...groupEntries.filter((entry) => !entry.practiceOnly)]
    : groupEntries;
  const byId = new Map(entries?.map((entry) => [entry.id, entry]));
  const stage = judging ? `${judging.phase}:${judging.round}:${judging.version}` : "";
  const finalistIds = rating.finalistSelection?.stage === stage ? rating.finalistSelection.ids : judging?.suggestedFinalistIds ?? [];
  const activeConfirmation = confirmations?.[finalistGroup];
  const selectedIds = activeConfirmation?.ids ?? finalistIds.filter((id) => rankedIds.has(id) && byId.get(id)?.group === finalistGroup);
  const groupCapacity = (group: Group) => confirmations?.[group]?.ids.length ??
    Math.min(finalistsPerGroup, rankings?.[group]?.length ?? 0);
  const otherCapacity = activeGroups.filter((group) => group !== finalistGroup)
    .reduce((total, group) => total + groupCapacity(group), 0);
  const minimum = Math.max(1, winnerCount - otherCapacity);
  const needsAnotherOrganizer = pendingGroups.length === 1 && activeGroups.length > 1 &&
    activeGroups.filter((group) => group !== pendingGroups[0]).every((group) => confirmations?.[group]?.confirmedByMe);
  const canConfirm = readyForFinalists && !activeConfirmation && !needsAnotherOrganizer;
  const savedWinnerIds = choosingPracticeWinners ? practiceWinnerIds : published;
  const savedPodiumRanked = choosingPracticeWinners ? judging?.practiceWinnersRanked === true : publishedRanked;
  const winnerStage = choosingPracticeWinners ? stage : `${stage}:${publishedRanked}:${JSON.stringify(published)}`;
  const savedPlaces = savedPodiumRanked ? savedWinnerIds ?? [] : [];
  const places = rating.winnerSelection?.stage === winnerStage ? rating.winnerSelection.ids : savedPlaces;
  const winnerOptions = entries?.filter(({ id }) => activeFinalistIds.has(id))
    .map(({ id, project }) => ({ id, project })).sort((a, b) => a.project.localeCompare(b.project)) ?? [];
  const placeCount = places.filter(Boolean).length;
  const validPodium = placeCount === winnerCount && new Set(places).size === winnerCount && places.every((id) => activeFinalistIds.has(id));
  const judgingHref = reviewHref("/judging", projectFilter);
  const resultsHref = reviewHref("/results", projectFilter);
  const scored = standings.filter((project) => project.score !== null)
    .sort((first, second) => (second.score ?? 0) - (first.score ?? 0));
  const tiedAcrossPodium = scored.some((project, index) => {
    const next = scored[index + 1];
    return next && project.score === next.score &&
      (index < winnerCount || places.includes(project.id) || places.includes(next.id));
  });
  const unscored = standings.filter((project) => project.score === null);
  function ratingCount(id: string) {
    const score = rating.scores[id];
    if (finalRound) return typeof score === "number" ? 1 : 0;
    return Array.isArray(score) ? score.filter((criterion) => criterion !== null).length : 0;
  }
  const completeProjects = judging?.eligibleIds.filter((id) => ratingCount(id) === (finalRound ? 1 : criteria.length)).length ?? 0;
  const winnerSelectionChanged = places.some((id, index) => id !== savedPlaces[index]);
  const remainingScorecards = judging ? Math.max(0, judging.total - judging.submitted) : 0;

  const hasExpandedProject = Boolean(expandedProject && visibleEntries?.some((entry) => entry.id === expandedProject));
  useEffect(() => {
    if (hasExpandedProject) document.getElementById(`project-${expandedProject}`)?.scrollIntoView();
  }, [expandedProject, hasExpandedProject]);

  function showFinalistGroup(group: Group) {
    setSelectedGroup(group);
    window.history.replaceState(window.history.state, "", reviewHref("/results", group));
  }

  function choosePlace(id: string, place: number | null) {
    const updated = podiumLabels.map((_, index) => places[index] ?? "");
    const previous = updated.indexOf(id);
    if (previous >= 0) updated[previous] = place === null ? "" : updated[place];
    if (place !== null) updated[place] = id;
    rating.setWinnerSelection({ stage: winnerStage, ids: updated });
    setWinnerStatus("");
  }

  function podiumSummary(ids: string[]) {
    return ids.map((id, index) => `${podiumLabels[index]} · ${byId.get(id)?.project ?? "Project"}`).join("\n");
  }

  async function savePracticeWinners(ids: string[]) {
    if (!choosingPracticeWinners || rating.working) return;
    if (ids.length && !validPodium) return;
    const message = ids.length ? `Save this private practice podium?\n\n${podiumSummary(ids)}`
      : "Clear the shared practice winner selection?";
    if (!window.confirm(message)) return;
    setWinnerStatus("");
    const updated = await rating.run({ action: "select-practice-winners", ids, ...(ids.length ? { ranked: true } : {}) });
    if (updated) {
      rating.setWinnerSelection(null);
      setWinnerStatus(ids.length ? "Practice winners saved." : "Practice winners cleared.");
    }
  }

  async function saveWinners(ids: string[]) {
    if (!canPublish || winnerPending.current) return;
    if (ids.length && !validPodium) return;
    const message = ids.length > 0
      ? `Publish this podium? Signed-in visitors will see the winners in the project gallery.\n\n${podiumSummary(ids)}`
      : "Unpublish the winners? The podium will be removed from the project gallery for signed-in visitors.";
    if (!window.confirm(message)) return;

    winnerPending.current = true;
    setSavingWinners(true);
    setWinnerError("");
    setWinnerStatus("");
    try {
      const response = await fetch("/api/winners", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, ...(ids.length ? { ranked: true } : {}) }),
      });
      const result = await response.json() as { ids?: string[]; ranked?: boolean; error?: string };
      if (!response.ok || !Array.isArray(result.ids)) {
        setWinnerError(result.error || "Couldn’t save the winners. Try again.");
        return;
      }
      setPublished(result.ids);
      setPublishedRanked(result.ranked === true);
      rating.setWinnerSelection(null);
      setWinnerStatus(result.ids.length ? "Winners published." : "Winners unpublished.");
    } catch {
      setWinnerError("Couldn’t confirm the update. Try again.");
    } finally {
      winnerPending.current = false;
      setSavingWinners(false);
    }
  }

  return (
    <section className="review" aria-labelledby="review-title">
      <div className="review-header">
        <div>
          <h2 id="review-title">{resultsScreen ? "Judging results" : "Review submissions"}</h2>
          {screen === "judging" && visibleEntries && <p>{visibleEntries.length} {visibleEntries.length === 1 ? "project" : "projects"}</p>}
        </div>
        {organizer && <a className="secondary" href="/api/export">Download CSV</a>}
      </div>
      {rating.enabled && (
        <section className="card winner-controls judging-panel" aria-labelledby="judging-title">
          <h3 id="judging-title">{judging ? `${practice ? "Practice · " : ""}${judging.round === 1 ? "First round" : "Final round"}` : "Judging"}</h3>
          {!judging && !rating.loadError && <p role="status">Loading judging…</p>}
          {judging && (
            <>
              {practice && <p>Practice scores apply to demo projects only.</p>}
              {judging.round === 1 && judging.group && <p>You’re rating group {judging.group} in this round.</p>}
              {resultsScreen && finalRound && !judging.complete && <p>The final round is open.</p>}
              {judging.finalized ? <p>{finalRound ? "Your final scores are submitted." : "Your ratings are submitted."}</p>
                : organizer && !judging.canSubmit ? <p>You’re viewing judging progress as an organizer.</p>
                  : resultsScreen ? <p>Submit your scorecard to see the rankings.</p>
                  : judging.canRate ? <p>{finalRound ? "Give each finalist one final score from 1 to 5 stars. Your scores save privately."
                    : "Give each eligible project 1–5 stars for each criterion. Your ratings save privately."}</p>
                    : <p>{finalRound ? "You have no finalists to score." : "You have no projects to rate in this round."}</p>}
              <p role="status">
                {!judging.finalized && judging.canRate && <>{completeProjects} of {judging.eligibleIds.length} {finalRound ? "finalists scored" : "projects rated"} · </>}
                {judging.submitted} of {judging.total} {finalRound ? "final scorecards submitted" : "judges submitted"}
                {finalRound && remainingScorecards > 0 && ` · ${remainingScorecards} still needed`}
                {rating.status && ` · ${rating.status}`}
              </p>
              <div className="winner-buttons">
                {resultsScreen && !judging.finalized && judging.canSubmit && <Link className="secondary" href={judgingHref}>Go to judging</Link>}
                {!resultsScreen && judging.finalized && <Link className="secondary" href={resultsHref}>View results</Link>}
                {!resultsScreen && !judging.finalized && judging.canSubmit && (
                  <button className="primary" type="button" disabled={rating.working || !entries || completeProjects !== judging.eligibleIds.length}
                    onClick={() => {
                      const confirmation = !judging.canRate ? "Submit your empty scorecard to see the rankings?"
                        : finalRound ? (practice ? "Submit your practice final scores?" : "Submit your final scores? Your scorecard will be locked.")
                          : practice ? "Submit your practice ratings for this round?" : "Submit your ratings? Your ratings will be final for this round.";
                      if (window.confirm(confirmation)) {
                        void rating.run({ action: "submit" }).then((result) => { if (result?.finalized) window.location.assign(resultsHref); });
                      }
                    }}>{finalRound ? "Submit final scores" : "Submit ratings"}</button>
                )}
                {organizer && practice && (
                  <button className="secondary" type="button" disabled={rating.working} onClick={() => {
                    if (window.confirm("Reset practice judging for everyone? This clears practice ratings and returns to the first round.")) {
                      void rating.run({ action: "reset" });
                    }
                  }}>Reset practice judging</button>
                )}
              </div>
            </>
          )}
          {rating.working && <p role="status">Updating judging…</p>}
          {rating.actionError && <p className="error" role="alert">{rating.actionError}</p>}
          {rating.saveError && (
            <>
              <p className="error" role="alert">{rating.saveError}</p>
              <button type="button" className="text-button" onClick={() => { void rating.flush(); }}>Retry saving ratings</button>
            </>
          )}
          {rating.loadError && (
            <>
              <p className="error" role="alert">{rating.loadError}</p>
              <button type="button" className="text-button" onClick={rating.refresh}>Refresh judging</button>
            </>
          )}
        </section>
      )}
      {resultsScreen && judging && rankings && entries && (
        <section className="card winner-controls rankings" aria-labelledby="rankings-title">
          <h3 id="rankings-title">{practice && "Practice · "}{judging.complete ? "Complete rankings" : "Provisional rankings"}</h3>
          <p>{finalRound ? "Points are the sum of the final scores from judges who have submitted."
            : "Points are the sum of all criteria scores from each judge who has submitted."}</p>
          <p>{judging.complete ? "All assigned judges have submitted." : "Totals update as more judges submit."}</p>
          {scored.length > 0 && (
            <ol className="ranking-list">
              {scored.map(({ id, group, score, judgeCount }) => (
                <li key={id} value={scored.findIndex((project) => project.score === score) + 1}>
                  <div className="ranking-row">
                    <span><b>{byId.get(id)?.project ?? "Project"}</b> · Group {group}</span>
                    <span><strong>{score} points</strong> · {judgeCount} scoring {judgeCount === 1 ? "judge" : "judges"}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {unscored.length > 0 && (
            <>
              <h4>Not yet rated</h4>
              <ul className="ranking-list">
                {unscored.map(({ id, group }) => (
                  <li key={id}><div className="ranking-row"><span><b>{byId.get(id)?.project ?? "Project"}</b> · Group {group}</span><span>0 scoring judges</span></div></li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      {readyForFinalists && (
        <section className="card winner-controls" aria-labelledby="finalist-title">
          <h3 id="finalist-title">Select finalists</h3>
          <p>Confirm up to {finalistsPerGroup} {finalistsPerGroup === 1 ? "finalist" : "finalists"} per group. The final round opens after every group with submissions is confirmed{activeGroups.length > 1 ? " by at least two organizers in total" : ""}.</p>
          <div role="status">
            {activeGroups.map((group) => {
              const confirmation = confirmations?.[group];
              return <p key={group}><strong>Group {group}</strong> · {confirmation
                ? `${confirmation.confirmedByMe ? "Confirmed by you" : "Confirmed by another organizer"} · ${confirmation.ids.length} ${confirmation.ids.length === 1 ? "finalist" : "finalists"}`
                : "Awaiting confirmation"}</p>;
            })}
          </div>
          {needsAnotherOrganizer && <p>Another organizer must confirm group {pendingGroups[0]}.</p>}
          {activeConfirmation && pendingGroups.length > 0 && (
            <div className="winner-buttons">
              <button type="button" className="secondary" onClick={() => showFinalistGroup(pendingGroups[0])}>Switch to Group {pendingGroups[0]}</button>
            </div>
          )}
          {canConfirm && (
            <>
              <p>Group {finalistGroup} · {selectedIds.length} of {groupCapacity(finalistGroup)} selected · At least {minimum} needed</p>
              {minimum > groupCapacity(finalistGroup) && <p>There aren’t enough finalists to fill all {winnerCount} places.</p>}
              <div className="winner-buttons">
                <button type="button" className="primary" disabled={rating.working || !entries || selectedIds.length < minimum}
                  onClick={() => {
                    if (window.confirm(`Confirm group ${finalistGroup} with ${selectedIds.length} ${selectedIds.length === 1 ? "finalist" : "finalists"}? This confirmation will be final.`)) {
                      void rating.run({ action: "confirm-finalists", group: finalistGroup, ids: selectedIds })
                        .then((result) => { if (result?.round === 2) window.location.assign(judgingHref); });
                    }
                  }}>Confirm group {finalistGroup} finalists</button>
              </div>
            </>
          )}
        </section>
      )}
      {practiceWinnersStage && (
        <section className="card winner-controls" aria-labelledby="practice-winner-title">
          <h3 id="practice-winner-title">Practice winners</h3>
          <p>Private rehearsal. Only organizers can see the saved selection.</p>
          {practiceWinnerIds === null ? <p>This practice final needs at least {winnerCount} {winnerCount === 1 ? "finalist" : "finalists"} to select winners.</p> : (
            <>
              <WinnerPodium options={winnerOptions} places={places} savedIds={practiceWinnerIds} ranked={savedPodiumRanked} tied={tiedAcrossPodium}
                disabled={rating.working} onChange={choosePlace} />
              <p>{placeCount} of {winnerCount} places assigned</p>
              <div className="winner-buttons">
                <button type="button" className="primary"
                  disabled={rating.working || !validPodium || !winnerSelectionChanged}
                  onClick={() => void savePracticeWinners(places)}>
                  {practiceWinnerIds.length ? "Update practice winners" : "Save practice winners"}
                </button>
                {practiceWinnerIds.length > 0 && <button type="button" className="secondary" disabled={rating.working}
                  onClick={() => void savePracticeWinners([])}>Clear practice winners</button>}
              </div>
              <p role="status">{rating.working ? "Saving practice winners…" : winnerStatus}</p>
            </>
          )}
        </section>
      )}
      {resultsScreen && organizer && phase === "actual" && (
        <section className="card winner-controls" aria-labelledby="winner-controls-title">
          <h3 id="winner-controls-title">Publish winners</h3>
          {!canPublish ? <p>You can publish {winnerCount} {winnerCount === 1 ? "winner" : "winners"} after final-round results are revealed.</p>
            : published === null ? (
              winnerError ? <button className="text-button" type="button" onClick={() => {
                setWinnerError("");
                setWinnerAttempt((current) => current + 1);
              }}>Try again</button> : <p role="status">Loading winners…</p>
            ) : (
              <>
                <p>Signed-in visitors will see the winners, places, demo links and any configured prizes in the project gallery.</p>
                <WinnerPodium options={winnerOptions} places={places} savedIds={published} ranked={savedPodiumRanked} tied={tiedAcrossPodium}
                  disabled={savingWinners} onChange={choosePlace} />
                <p>{placeCount} of {winnerCount} places assigned</p>
                <div className="winner-buttons">
                  <button className="primary" type="button"
                    disabled={savingWinners || !validPodium || !winnerSelectionChanged}
                    onClick={() => void saveWinners(places)}>
                    {published.length ? "Update winners" : "Publish winners"}
                  </button>
                  {published.length > 0 && <button className="secondary" type="button" disabled={savingWinners}
                    onClick={() => void saveWinners([])}>Unpublish winners</button>}
                </div>
                <p role="status">{savingWinners ? "Saving winners…" : winnerStatus}</p>
              </>
            )}
          {winnerError && <p className="error" role="alert">{winnerError}</p>}
        </section>
      )}
      {entries && judging?.round === 1 && (screen === "judging" || readyForFinalists) && (
        <div className="review-controls" id="review-projects">
          <label htmlFor="review-group">Project group</label>
          <select id="review-group" value={filter} onChange={(event) => {
            const value = reviewFilter(event.target.value);
            if (readyForFinalists && value && activeGroups.includes(value)) {
              showFinalistGroup(value);
              return;
            }
            const href = reviewHref(resultsScreen ? "/results" : "/judging", value);
            // Vinext client navigation fails in the built preview, so take the browser route after saving.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            void rating.flush().then((saved) => { if (saved) window.location.assign(`${href}#review-projects`); });
          }}>
            {!readyForFinalists && <option value="all">All groups</option>}
            {(readyForFinalists ? activeGroups : judgingGroups).map((group) => (
              <option key={group} value={group}>Group {group}</option>
            ))}
          </select>
        </div>
      )}
      {(error || !resultsScreen || rankings || canPublish || choosingPracticeWinners) && (error ? (
        <div className="card review-status">
          <p role="alert">{error}</p>
          <button type="button" className="text-button" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Try again</button>
        </div>
      ) : !visibleEntries ? <p className="card review-status" role="status">Loading submissions…</p>
        : visibleEntries.length === 0 ? <p className="card review-status">{filter === "all" ? "No projects submitted yet." : "No projects in this group yet."}</p>
        : visibleEntries.map((entry, index) => (
          <Fragment key={entry.id}>
            {separatePracticeEntries && (index === 0 || Boolean(visibleEntries[index - 1].practiceOnly) !== Boolean(entry.practiceOnly)) &&
              <h3 className="review-project-heading">{entry.practiceOnly ? (finalRound ? "Practice finalists" : "Practice projects") : "Official submissions"}</h3>}
          <article className="card entry" id={`project-${entry.id}`}>
            <details open={entry.id === expandedProject || undefined}>
              <summary>
                <span>
                  <strong>{entry.project}</strong>
                  <span className="entry-members">Group {entry.group} · {entry.members.join(", ")}</span>
                  <span className="entry-members">
                    {entry.practiceOnly ? "Example date" : "Submitted"} <time dateTime={entry.createdAt}>{date.format(new Date(entry.createdAt))} ({timeZone})</time>
                  </span>
                </span>
                {judging?.eligibleIds.includes(entry.id)
                  ? <span className="readiness">{finalRound
                    ? (ratingCount(entry.id) ? `Final score ${rating.scores[entry.id]}/5` : "Score pending")
                    : `${ratingCount(entry.id)} / ${criteria.length} rated`}</span>
                  : !entry.promptOutcome && entry.readiness && <span className="readiness">{entry.readiness}</span>}
              </summary>
              <div className="entry-content">
                {entry.practiceOnly ? <p className="entry-meta">Fictional practice project.</p>
                  : organizer && entry.email && <p className="entry-meta">Contact {entry.email}</p>}
                <div className="artifact-links">
                  <ArtifactLink label={entry.practiceOnly ? "Demo" : "Watch demo"} value={entry.demo} http placeholder={entry.practiceOnly} />
                  <ArtifactLink label={entry.practiceOnly ? "Code or artifact" : "Open code or artifact"} value={entry.repo} http placeholder={entry.practiceOnly} />
                  <ArtifactLink label={entry.practiceOnly ? "Live project" : "Open live project"} value={entry.live} http placeholder={entry.practiceOnly} />
                  <ArtifactLink label="Open shared conversation" value={entry.conversationUrl} placeholder={entry.practiceOnly} />
                </div>
                {judging?.eligibleIds.includes(entry.id) && <RatingStars projectId={entry.id} scores={rating.scores[entry.id]} finalRound={finalRound}
                  disabled={resultsScreen || !judging.canRate || judging.finalized || rating.working} onRate={(criterion, score) => rating.rate(entry.id, criterion, score)} />}
                <dl className="entry-answers">
                  {answers.map(([name, label]) => <div key={name}><dt>{label}</dt><dd><ReviewText value={entry[name]} placeholder={entry.practiceOnly} /></dd></div>)}
                  <SubmittedLinks label="Additional links" value={entry.additionalLinks} placeholder={entry.practiceOnly} />
                  <SubmittedLinks label="Social media posts" value={entry.socialPosts} placeholder={entry.practiceOnly} />
                  {entry.promptOutcome ? (
                    <div><dt>Prompt outcome</dt><dd><ReviewReport value={entry.promptOutcome} placeholder={entry.practiceOnly} /></dd></div>
                  ) : (
                    <>
                      {entry.testing && <div><dt>Testing and limitations</dt><dd><ReviewText value={entry.testing} placeholder={entry.practiceOnly} /></dd></div>}
                      {entry.data && <div><dt>Data handling and persistence</dt><dd><ReviewText value={entry.data} placeholder={entry.practiceOnly} /></dd></div>}
                    </>
                  )}
                </dl>
              </div>
            </details>
            {readyForFinalists && entry.group === finalistGroup && (
              <div className="entry-actions">
                  <label className="winner-choice">
                    <input type="checkbox" checked={selectedIds.includes(entry.id)}
                      disabled={!canConfirm || rating.working || (!selectedIds.includes(entry.id) && selectedIds.length >= finalistsPerGroup)}
                      aria-label={`Select ${entry.project} as a finalist`}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        rating.setFinalistSelection({ stage, ids: checked ? [...finalistIds, entry.id] : finalistIds.filter((id) => id !== entry.id) });
                      }} />
                    Select as finalist
                  </label>
              </div>
            )}
          </article>
          </Fragment>
        )))}
    </section>
  );
}
