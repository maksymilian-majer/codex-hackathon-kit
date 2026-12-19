import type { ReactNode } from "react";
import { getChatGPTUser } from "../chatgpt-auth";
import { JudgingProvider } from "../judging-provider";
import { canJudge, roleFor } from "../roles";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: ReactNode }) {
  const user = await getChatGPTUser();
  const enabled = user !== null && (canJudge(user.email) || roleFor(user.email) === "organizer");
  return <JudgingProvider enabled={enabled}>{children}</JudgingProvider>;
}
