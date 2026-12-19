import { requireReviewer } from "../../review-access";
import { reviewFilter, reviewHref } from "../../review-navigation";
import { Review } from "../../review";
import { SiteFrame } from "../../site-frame";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ group?: string; project?: string }> }) {
  const query = await searchParams;
  const filter = reviewFilter(query.group);
  const destination = reviewHref("/judging", filter);
  const project = typeof query.project === "string" ? query.project : undefined;
  const { role } = await requireReviewer(project ? `${destination}${filter ? "&" : "?"}project=${encodeURIComponent(project)}` : destination);
  return (
    <SiteFrame role={role} screen="judging" filter={filter}>
      <Review organizer={role === "organizer"} screen="judging" projectFilter={filter} expandedProject={project} />
    </SiteFrame>
  );
}
