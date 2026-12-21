import { notFound, redirect } from "next/navigation";
import { getReviewProject } from "../../../api/submissions/review";
import { requireReviewer } from "../../../review-access";
import { reviewFilter, reviewHref } from "../../../review-navigation";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ group?: string; from?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const filter = reviewFilter(query.group);
  const fromResults = query.from === "results";
  const path = reviewHref(`/judging/${encodeURIComponent(id)}`, filter);
  const { role } = await requireReviewer(fromResults ? `${path}${filter ? "&" : "?"}from=results` : path);
  const entry = await getReviewProject(id, role);
  if (!entry) notFound();
  const project = encodeURIComponent(id);
  const target = reviewHref("/judging", filter === "all" ? filter : entry.group);
  redirect(`${target}&project=${project}#project-${project}`);
}
