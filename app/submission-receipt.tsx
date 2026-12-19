import { hackathonConfig } from "@/hackathon.config";

export function SubmissionReceipt({ id, createdAt, pending = false }: { id: string; createdAt: string; pending?: boolean }) {
  const received = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: hackathonConfig.timeZone,
  }).format(new Date(createdAt));
  return (
    <section className="card receipt" aria-live="polite">
      <span className="receipt-mark" aria-hidden="true">✓</span>
      <h2>Project submitted</h2>
      <dl>
        <dt>Submission ID</dt><dd>{id}</dd>
        <dt>Received</dt><dd><time dateTime={createdAt}>{received} ({hackathonConfig.timeZone})</time></dd>
      </dl>
      {pending
        ? <p><a href={`/receipt/${encodeURIComponent(id)}`}>Open submission receipt</a></p>
        // Use native navigation because the Vinext Link handler fails in the built preview.
        // eslint-disable-next-line @next/next/no-html-link-for-pages
        : <p><a href="/">Back to hackathon</a></p>}
    </section>
  );
}
