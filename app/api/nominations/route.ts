import { getChatGPTUser } from "@/app/chatgpt-auth";
import { json } from "../responses";

export const dynamic = "force-dynamic";

export async function PUT() {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT." }, 401);
  return json({ error: "Nominations have been replaced by project ratings." }, 410);
}
