import { requireChatGPTUser } from "../chatgpt-auth";
import { ParticipantView } from "../participant-view";
import { roleFor } from "../roles";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireChatGPTUser("/submit");
  return <ParticipantView email={user.email} role={roleFor(user.email)} />;
}
