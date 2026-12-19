import { redirect } from "next/navigation";
import { listGalleryWinners } from "./api/gallery/store";
import { requireChatGPTUser } from "./chatgpt-auth";
import { roleFor } from "./roles";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  if ((await searchParams).preview === "participant") redirect("/preview");
  const user = await requireChatGPTUser("/");
  if (roleFor(user.email) !== "participant") redirect("/judging");

  const winners = await listGalleryWinners();
  redirect(winners.length > 0 ? "/gallery" : "/submit");
}
