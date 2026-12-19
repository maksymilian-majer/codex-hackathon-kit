import { redirect } from "next/navigation";
import { requireChatGPTUser } from "./chatgpt-auth";
import { ParticipantView } from "./participant-view";
import { roleFor } from "./roles";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  if ((await searchParams).preview === "participant") redirect("/preview");
  const user = await requireChatGPTUser("/");
  if (roleFor(user.email) !== "participant") redirect("/judging");
  return <ParticipantView email={user.email} />;
}
