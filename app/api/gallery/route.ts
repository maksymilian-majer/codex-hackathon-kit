import { getChatGPTUser } from "@/app/chatgpt-auth";
import { json } from "../responses";
import { listGalleryProjects } from "./store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to view the projects." }, 401);

  try {
    return json({ projects: await listGalleryProjects() });
  } catch {
    return json({ error: "We could not load the projects. Please try again." }, 500);
  }
}
