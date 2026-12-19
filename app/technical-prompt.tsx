"use client";

import { useEffect, useState } from "react";

const promptPath = "/hackathon-prompt.md";

export function TechnicalPrompt() {
  const [prompt, setPrompt] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadPrompt() {
      try {
        const response = await fetch(promptPath, { signal: controller.signal });
        if (!response.ok) throw new Error("Prompt unavailable");
        const text = await response.text();
        if (!controller.signal.aborted) setPrompt(text);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    }
    void loadPrompt();
    return () => controller.abort();
  }, [attempt]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyStatus("Prompt copied.");
    } catch {
      setCopyStatus("Couldn’t copy automatically. Select the prompt text or download it.");
    }
  }

  return (
    <section className="technical-prompt" aria-labelledby="technical-prompt-title">
      <h3 id="technical-prompt-title">Technical prompt</h3>
      <p>Run this prompt in your Codex or ChatGPT project conversation. Remove secrets, personal information, and real customer data before sharing publicly.</p>
      <div className="prompt-actions">
        <button type="button" className="primary" disabled={!prompt} onClick={() => void copyPrompt()}>Copy prompt</button>
        <a className="secondary" href={promptPath} download>Download prompt</a>
      </div>
      {loadError && <p role="alert">Couldn’t load the prompt. <button className="text-button" type="button" onClick={() => {
        setLoadError(false);
        setAttempt((previous) => previous + 1);
      }}>Try again</button></p>}
      {copyStatus && <p role="status">{copyStatus}</p>}
      <details>
        <summary>Read the prompt</summary>
        {prompt && <pre tabIndex={0}>{prompt}</pre>}
        {!prompt && !loadError && <p role="status">Loading prompt…</p>}
      </details>
    </section>
  );
}
