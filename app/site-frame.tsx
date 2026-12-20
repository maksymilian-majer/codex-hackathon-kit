import type { ReactNode } from "react";
import { hackathonConfig } from "@/hackathon.config";
import { chatGPTSignOutPath } from "./chatgpt-auth";
import { ReviewLink as Link } from "./judging-provider";
import { reviewHref } from "./review-navigation";
import type { Group } from "./use-judging";

const { name, description, branding, submissionDeadline, timeZone, rules, criteria, finalistsPerGroup, winnerCount } = hackathonConfig;
const deadline = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long", timeStyle: "short", timeZone,
}).format(new Date(submissionDeadline));

type Screen = "gallery" | "submission" | "preview" | "judging" | "results" | "receipt";
type Role = "participant" | "judge" | "organizer";

export function SiteFrame({
  children, role, screen, filter = null,
}: { children: ReactNode; role: Role; screen: Screen; filter?: Group | "all" | null }) {
  const reviewer = role === "organizer" || role === "judge";
  const preview = screen === "preview";
  const gallery = screen === "gallery";
  const eventBrandLabel = name === branding.label || name.startsWith(`${branding.label} `) ? name : `${branding.label} for ${name}`;
  const brandLabel = gallery && branding.label ? eventBrandLabel : branding.label;
  return (
    <>
      <header className={gallery ? "top gallery-top" : "top"}>
        <div className="shell top-inner">
          <div className="site-label">{name}</div>
          <nav className="top-actions" aria-label="Main navigation">
            <Link href="/gallery" aria-current={gallery ? "page" : undefined}>Gallery</Link>
            {!preview && <Link href="/submit"
              aria-current={screen === "submission" ? "page" : undefined}>Submit</Link>}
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
        <section className={gallery ? "hero gallery-hero" : "hero"} aria-labelledby="event-title">
          {branding.heroImage && (
            // The supplied backdrop contains a central wordmark. Keep it below the clipped hero.
            // eslint-disable-next-line @next/next/no-img-element
            <img className={branding.heroImage === "/codex.webp" ? "hero-art codex-hero-art" : "hero-art"} src={branding.heroImage} alt="" />
          )}
          <div className="hero-content">
            {(branding.mark || brandLabel) && (
              <div className="hero-brand">
                {branding.mark && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={branding.mark} width="38" height="38" alt="" />
                )}
                {brandLabel}
              </div>
            )}
            <h1 id="event-title">{gallery ? "Project gallery" : name}</h1>
            {!gallery && description && <p className="event-description">{description}</p>}
            {!gallery && <div className="deadline">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" />
              </svg>
              <span>Submission deadline <time dateTime={submissionDeadline}>{deadline}</time> ({timeZone})</span>
            </div>}
          </div>
        </section>
        {gallery ? children : <div className="submission-layout">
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
        </div>}
      </main>
    </>
  );
}
