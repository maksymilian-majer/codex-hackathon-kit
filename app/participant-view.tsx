import { submissionsClosed } from "./api/submissions/validation";
import { listWinners } from "./api/winners/store";
import { SiteFrame } from "./site-frame";
import { SubmissionForm } from "./submission-form";

export async function ParticipantView({ email, preview = false }: { email: string; preview?: boolean }) {
  const winners = await listWinners();
  return (
    <SiteFrame role={preview ? "organizer" : "participant"} screen={preview ? "preview" : "submission"} winners={winners}>
      {!preview && submissionsClosed() ? (
        <section className="card closed" aria-labelledby="closed-title">
          <h2 id="closed-title">Submissions closed</h2>
          <p>Judging is underway. You can still open your receipt using the link you received after submitting.</p>
        </section>
      ) : <SubmissionForm email={email} preview={preview} />}
    </SiteFrame>
  );
}
