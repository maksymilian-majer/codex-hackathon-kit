import { notFound } from "next/navigation";
import { requireChatGPTUser } from "../chatgpt-auth";
import { ParticipantView } from "../participant-view";
import { roleFor } from "../roles";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireChatGPTUser("/preview");
  if (roleFor(user.email) !== "organizer") notFound();
  return <ParticipantView email={user.email} role="organizer" preview />;
}
