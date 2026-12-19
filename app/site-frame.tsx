import type { ReactNode } from "react";
import { hackathonConfig } from "@/hackathon.config";
import { chatGPTSignOutPath } from "./chatgpt-auth";
import { ReviewLink as Link } from "./judging-provider";
import { reviewHref } from "./review-navigation";
import type { Group } from "./use-judging";
import { podiumLabel } from "./winner-podium";

const { name, description, submissionDeadline, timeZone, rules, criteria, finalistsPerGroup, winnerCount } = hackathonConfig;
const deadline = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long", timeStyle: "short", timeZone,
}).format(new Date(submissionDeadline));

type Screen = "submission" | "preview" | "judging" | "results" | "receipt";
type Role = "participant" | "judge" | "organizer";

export function SiteFrame({
  children, role, screen, winners = [], filter = null,
}: { children: ReactNode; role: Role; screen: Screen; winners?: { project: string; place?: number }[]; filter?: Group | "all" | null }) {
  const reviewer = role === "organizer" || role === "judge";
  const preview = screen === "preview";
  const placedWinners = [...winners].sort((a, b) => a.place && b.place
    ? a.place - b.place : a.project.localeCompare(b.project));
  return (
    <>
      <header className="top">
        <div className="shell top-inner">
          <div className="site-label">{name}</div>
          <nav className="top-actions" aria-label="Account">
            {reviewer && !preview && <>
              <Link href={reviewHref("/judging", filter)} aria-current={screen === "judging" ? "page" : undefined}>Judging</Link>
              <Link href={reviewHref("/results", filter)} aria-current={screen === "results" ? "page" : undefined}>Results</Link>
            </>}
            {role === "organizer" && <Link href={preview ? "/judging" : "/preview"}>{preview ? "Exit preview" : "Preview as participant"}</Link>}
            <a href={chatGPTSignOutPath("/")} target="_top">Sign out</a>
          </nav>
        </div>
      </header>
      <main className="shell">
        {preview && <p className="preview-notice"><strong>Participant preview.</strong> Form entries won’t be saved or submitted.</p>}
        <section className="hero" aria-labelledby="event-title">
          <div className="hero-content">
            <h1 id="event-title">{name}</h1>
            {description && <p className="event-description">{description}</p>}
            <div className="deadline">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" />
              </svg>
              <span>Submission deadline <time dateTime={submissionDeadline}>{deadline}</time> ({timeZone})</span>
            </div>
          </div>
        </section>
        {winners.length > 0 && (
          <section className="winners" aria-labelledby="winners-title">
            <h2 id="winners-title">Hackathon winners</h2>
            <ul>{placedWinners.map(({ project, place }, index) => (
              <li key={index}>{place && <span className="published-place">{podiumLabel(place)}</span>}{project}</li>
            ))}</ul>
          </section>
        )}
        <div className="submission-layout">
          {children}
          <aside className="guide" aria-labelledby="guide-title">
            <h2 id="guide-title">How judging works</h2>
            <p>Judges rate projects in the first round. Organizers advance up to {finalistsPerGroup} {finalistsPerGroup === 1 ? "finalist" : "finalists"} per group. Judges give each finalist one score in the final round, and organizers select {winnerCount} {winnerCount === 1 ? "winner" : "winners"}.</p>
            <dl className="criteria">
              {criteria.map(({ label, description }, index) => <div key={index}><dt>{label}</dt><dd>{description}</dd></div>)}
            </dl>
            {rules.length > 0 && <div className="event-rules">
              <h3>Event rules</h3>
              <ul>{rules.map((rule, index) => <li key={index}>{rule}</li>)}</ul>
            </div>}
          </aside>
        </div>
      </main>
    </>
  );
}
