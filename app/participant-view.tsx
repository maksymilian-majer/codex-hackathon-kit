import { submissionsClosed } from "./api/submissions/validation";
import type { roleFor } from "./roles";
import { SiteFrame } from "./site-frame";
import { SubmissionForm } from "./submission-form";

export function ParticipantView({ email, role, preview = false }: {
  email: string;
  role: ReturnType<typeof roleFor>;
  preview?: boolean;
}) {
  return (
    <SiteFrame role={role} screen={preview ? "preview" : "submission"}>
      {!preview && submissionsClosed() ? (
        <section className="card closed" aria-labelledby="closed-title">
          <h2 id="closed-title">Submissions closed</h2>
          <p><a href="/gallery">View the project gallery</a></p>
          <p>You can still open your receipt using the link you received after submitting.</p>
        </section>
      ) : <SubmissionForm email={email} preview={preview} />}
    </SiteFrame>
  );
}
