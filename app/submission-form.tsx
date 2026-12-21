"use client";

import { hackathonConfig } from "@/hackathon.config";

import { useMemo, useRef, useState } from "react";
import { SubmissionReceipt } from "./submission-receipt";
import { isPublicConversationUrl } from "./api/submissions/validation";
import { parsePromptOutcome } from "./api/submissions/prompt-outcome";
import { ReportSections } from "./report-sections";
import { TechnicalPrompt } from "./technical-prompt";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useDraft, withReportProjectName } from "./use-draft";
import type { FormFields } from "./use-draft";

const inputLength: Partial<Record<keyof FormFields, number>> = {
  project: 180, email: 254, demo: 2048, repo: 2048, live: 2048,
  additionalLinks: 8000, socialPosts: 8000, conversationUrl: 2048, promptOutcome: 50_000,
};

export function SubmissionForm({ email, preview = false }: { email: string; preview?: boolean }) {
  const { values, updateValues, status, pauseSaving, resumeSaving, retry } = useDraft(email, preview);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportTouched, setReportTouched] = useState(false);
  const manuallyNamed = useRef(false);
  const submitting = useRef(false);
  const [unconfirmed, setUnconfirmed] = useState<FormFields | null>(null);
  const [receipt, setReceipt] = useState<{ id: string; createdAt: string } | null>(null);
  const loadingDraft = status === "loading" || status === "load-error";
  const retryReceipt = unconfirmed === values;
  const draftConflict = status === "conflict" && !retryReceipt;
  const report = useMemo(() => parsePromptOutcome(values.promptOutcome), [values.promptOutcome]);
  const hasReport = Boolean(values.promptOutcome.trim());
  const showReportErrors = !report.ok && (reportTouched || (hasReport && status === "saved"));

  type FieldName = Exclude<keyof FormFields, "members">;

  function field(name: FieldName, label: string, help?: ReactNode, kind = "text", optional = false) {
    const props = {
      id: name,
      name,
      value: values[name],
      required: !optional,
      "aria-describedby": help ? name + "-help" : undefined,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (name === "project") manuallyNamed.current = true;
        updateValues({ ...values, [name]: event.target.value });
      },
    };
    return (
      <div className="field">
        <label htmlFor={name}>{label}{optional && <span className="optional">Optional</span>}</label>
        {help && <div className="field-help" id={name + "-help"}>{help}</div>}
        {kind === "textarea" ? (
          <textarea {...props} rows={4} maxLength={inputLength[name] ?? 6000} />
        ) : <input {...props} type={kind} maxLength={inputLength[name]} autoComplete={kind === "email" ? "email" : undefined}
          pattern={kind === "email" ? "[^@\\s]+@[^@\\s.]+(?:\\.[^@\\s.]+)+" : undefined} />}
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || loadingDraft || draftConflict) return;
    if (!report.ok) {
      setReportTouched(true);
      setError("");
      document.getElementById("promptOutcome")?.focus();
      return;
    }
    for (const control of Array.from(event.currentTarget.elements)) {
      const element: unknown = control;
      if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) continue;
      if (element.required && !element.value.trim()) {
        setError("Complete each required field before submitting.");
        element.focus();
        return;
      }
    }
    if (!isPublicConversationUrl(values.conversationUrl)) {
      setError("Enter a public Codex or ChatGPT shared conversation URL.");
      document.getElementById("conversationUrl")?.focus();
      return;
    }

    for (const name of ["demo", "repo", "live", "additionalLinks", "socialPosts"] as const) {
      const isList = name === "additionalLinks" || name === "socialPosts";
      const links = isList ? values[name].split(/\r?\n/) : [values[name]];
      for (const line of links) {
        const value = line.trim();
        if (!value) continue;
        const url = URL.canParse(value) && /^https?:\/\/[^/\\\s]/i.test(value) ? new URL(value) : null;
        if (!url || url.username || url.password || (url.protocol !== "https:" && name !== "repo") ||
            (isList && (value.length > 2048 || /\s/.test(value)))) {
          setError(isList ? "Enter one valid HTTPS URL per line." :
            name === "repo" ? "Enter an HTTP or HTTPS link for the artifact." : "Use an HTTPS link.");
          document.getElementById(name)?.focus();
          return;
        }
      }
    }

    if (preview) {
      setError("Participant preview is active. Your project wasn’t submitted.");
      return;
    }

    setError("");
    setBusy(true);
    submitting.current = true;
    let received = false;
    try {
      const draftIdentity = await pauseSaving(retryReceipt);
      if (draftIdentity === null) {
        setError("Couldn’t prepare your draft for submission. Try again.");
        return;
      }
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, ...draftIdentity, members: values.members.map((member) => member.trim()) }),
      });
      const result = await response.json() as { error?: string; id?: string; createdAt?: string };
      if (!response.ok) {
        setUnconfirmed(response.status >= 500 ? values : null);
        setError(result.error || "The submission could not be saved. Try again.");
        return;
      }
      if (typeof result.id !== "string" || typeof result.createdAt !== "string") {
        throw new Error("Missing submission receipt");
      }
      received = true;
      setReceipt({ id: result.id, createdAt: result.createdAt });
      window.location.replace(`/receipt/${encodeURIComponent(result.id)}`);
    } catch {
      setUnconfirmed(values);
      setError("We couldn’t confirm the submission. Check your connection and try again.");
    } finally {
      if (!received) resumeSaving();
      submitting.current = false;
      setBusy(false);
    }
  }

  if (receipt) return <SubmissionReceipt {...receipt} pending />;

  return (
    <section className="card" aria-labelledby="submission-title">
      <div className="form-header">
        <h2 id="submission-title">Submit your project</h2>
        <p>{hackathonConfig.maxTeamSize === 1 ? "Individual entries only." : `Teams can have up to ${hackathonConfig.maxTeamSize} people.`}</p>
        <p>You can submit up to {hackathonConfig.maxSubmissionsPerUser} {hackathonConfig.maxSubmissionsPerUser === 1 ? "project" : "projects"}.</p>
        <p>{hackathonConfig.galleryOpenBeforeDeadline ? "Once you submit, signed-in attendees" : "After the submission deadline, signed-in attendees"} can see your project name, team names, a short description, and any shareable demo link. If your project wins, they can also see its place and any listed prizes. The report and conversation link are for reviewers, and the contact email is for organizers.</p>
      </div>
      <form className="submission-form" onSubmit={handleSubmit}>
        <TechnicalPrompt />
        {loadingDraft && <div className="draft-status">
          <p role="status">{status === "loading" ? "Loading your draft…" : "Couldn’t load your draft."}</p>
          {status === "load-error" && <button className="text-button" type="button" onClick={retry}>Try again</button>}
        </div>}
        <fieldset disabled={busy || loadingDraft} className="submission-fields">
          <legend className="sr-only">Project submission</legend>
          <fieldset className="fields submission-group">
            <legend>Prompt outcome</legend>
            <div className="field">
              <label htmlFor="promptOutcome">Agent response</label>
              <p className="field-help" id="promptOutcome-help">Paste the full technical report. You can edit the original text here.</p>
              <textarea id="promptOutcome" name="promptOutcome" required rows={10} maxLength={inputLength.promptOutcome}
                value={values.promptOutcome} aria-describedby="promptOutcome-help promptOutcome-feedback"
                aria-invalid={showReportErrors || undefined}
                onPaste={() => setReportTouched(true)}
                onBlur={() => setReportTouched(true)}
                onInvalid={() => setReportTouched(true)}
                onChange={(event) => {
                  const next = { ...values, promptOutcome: event.target.value };
                  updateValues(manuallyNamed.current ? next : withReportProjectName(next));
                }} />
              <div id="promptOutcome-feedback" className={showReportErrors ? "report-feedback report-error" : "report-feedback"} role="status">
                {report.ok ? <p>Both report sections recognized.</p> : showReportErrors ? (
                  <>
                    <p>The report needs a few fixes.</p>
                    <ul>{report.errors.map((message) => <li key={message}>{message}</li>)}</ul>
                  </>
                ) : hasReport ? <p>Check the report structure.</p> : null}
              </div>
            </div>
            {report.ok && <section className="report-preview" aria-labelledby="parsed-report-title">
              <h3 id="parsed-report-title">Parsed report</h3>
              <ReportSections projectSummary={report.projectSummary} workingCode={report.workingCode} />
            </section>}
            {field("conversationUrl", "Public conversation link", "Paste the public Codex or ChatGPT share link. Check that it opens while signed out.", "url")}
          </fieldset>
          <fieldset className="fields submission-group">
            <legend>Project and team</legend>
            {field("project", "Project name")}
            <fieldset className="members">
              <legend>Team members</legend>
              <p>Include yourself and each teammate.</p>
              {values.members.map((member, index) => (
                <div className="member-row" key={index}>
                  <label className="sr-only" htmlFor={`member-${index}`}>Team member {index + 1} full name</label>
                  <input id={`member-${index}`} value={member} placeholder={`Full name ${index + 1}`} maxLength={120} required
                    onChange={(event) => {
                      updateValues({ ...values, members: values.members.map((name, position) => position === index ? event.target.value : name) });
                    }}
                  />
                  {index > 0 && <button className="text-button" type="button" aria-label={`Remove team member ${index + 1}`} onClick={() => {
                    updateValues({ ...values, members: values.members.filter((_, position) => position !== index) });
                  }}>Remove</button>}
                </div>
              ))}
              {values.members.length < hackathonConfig.maxTeamSize && <button className="text-button add-member" type="button"
                onClick={() => updateValues({ ...values, members: [...values.members, ""] })}>+ Add teammate</button>}
            </fieldset>
            {field("email", "Contact email", "Only the organizers can see this.", "email")}
            {field("demo", "Demo video", "Share a video signed-in attendees can open. Show an example from input to result.", "url")}
            {field("repo", "Code repository or project artifact", <>
              <p>Include a README or run instructions with your link.</p>
              <p>For a private repository, make sure your organizers can access it.</p>
              {hackathonConfig.organizerContacts.length > 0 && <ul className="repository-contacts">
                {hackathonConfig.organizerContacts.map(({ name, email }, index) => (
                  <li key={index}><a href={`mailto:${email}`}>{name}</a></li>
                ))}
              </ul>}
            </>, "url", true)}
          </fieldset>
          <fieldset className="fields submission-group">
            <legend>Problem &amp; impact</legend>
            {field("problem", "Problem and workflow", "Who has this problem, how do they handle it today, and how would they use your solution?", "textarea")}
            {field("impact", "Impact", "Use one metric with a unit. Say whether the scenario is real or fictional and the impact measured or estimated. Give the baseline and result, or show your assumptions and calculation.", "textarea")}
            {field("original", "What’s original", "Describe the part of the workflow or implementation that your team came up with.", "textarea")}
            {field("codex", "How you used Codex", "Describe the parts of the project Codex helped you build, test, or improve.", "textarea")}
            {field("live", "Live project link", "If judges can try a hosted version, share the URL.", "url", true)}
            {field("additionalLinks", "Additional links", "Enter one HTTPS URL per line.", "textarea", true)}
            {field("socialPosts", "Social media posts", "Enter one HTTPS URL per line.", "textarea", true)}
          </fieldset>
        </fieldset>
        <p className="safety-note">Keep credentials and real customer data out of your answers and linked materials.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions">
          {!preview && !loadingDraft && <div className="draft-status">
            <p role="status">
              {status === "saving" ? "Saving…" : status === "saved" ? "Draft saved" :
                status === "save-error" ? "Couldn’t save your draft." :
                  status === "conflict" ? (retryReceipt ? "Retry submission to confirm your receipt." :
                    "Your saved draft changed. Reloading will discard unsaved changes here.") :
                    "Draft · Saves as you type"}
            </p>
            {status === "save-error" && <button className="text-button" type="button" onClick={retry}>Retry save</button>}
            {draftConflict && <button className="text-button" type="button" onClick={() => window.location.reload()}>Reload latest draft</button>}
          </div>}
          <button className="primary" type="submit" disabled={busy || loadingDraft || draftConflict}>
            {busy ? "Submitting…" : "Submit project"}
          </button>
        </div>
      </form>
    </section>
  );
}
