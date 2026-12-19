import { notFound } from "next/navigation";
import { requireChatGPTUser } from "./chatgpt-auth";
import { roleFor } from "./roles";

export async function requireReviewer(path: string) {
  const user = await requireChatGPTUser(path);
  const role = roleFor(user.email);
  if (role === "participant") notFound();
  return { role };
}
