import { getChatGPTUser } from "@/app/chatgpt-auth";
import { roleFor } from "@/app/roles";
import { officialScoresForExport } from "../judging/state";
import { listSubmissions } from "../submissions/store";
import { exportCsv } from "./csv";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) {
    return Response.json({ error: "Sign in with ChatGPT to export submissions." }, { status: 401, headers });
  }
  if (roleFor(user.email) !== "organizer") {
    return Response.json({ error: "Only organizers can export submissions." }, { status: 403, headers });
  }

  try {
    const [entries, scores] = await Promise.all([listSubmissions(), officialScoresForExport(user.email.trim().toLowerCase())]);
    return new Response(exportCsv(entries.map((entry) => ({
      ...entry, round1Total: scores.roundOne[entry.id], finalRoundTotal: scores.finalRound[entry.id],
    }))), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="hackathon-submissions.csv"',
      },
    });
  } catch {
    return Response.json({ error: "We could not export submissions. Please try again." }, { status: 500, headers });
  }
}
