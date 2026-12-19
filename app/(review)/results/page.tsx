import { requireReviewer } from "../../review-access";
import { reviewFilter, reviewHref } from "../../review-navigation";
import { Review } from "../../review";
import { SiteFrame } from "../../site-frame";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const filter = reviewFilter((await searchParams).group);
  const { role } = await requireReviewer(reviewHref("/results", filter));
  return (
    <SiteFrame role={role} screen="results" filter={filter}>
      <Review organizer={role === "organizer"} screen="results" projectFilter={filter} />
    </SiteFrame>
  );
}
