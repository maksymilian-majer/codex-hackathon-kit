import { notFound } from "next/navigation";
import { getSubmissionReceipt } from "../../api/submissions/receipts";
import { requireChatGPTUser } from "../../chatgpt-auth";
import { roleFor } from "../../roles";
import { SiteFrame } from "../../site-frame";
import { SubmissionReceipt } from "../../submission-receipt";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireChatGPTUser(`/receipt/${encodeURIComponent(id)}`);
  const receipt = await getSubmissionReceipt(id, user.userId);
  if (!receipt) notFound();
  return (
    <SiteFrame role={roleFor(user.email)} screen="receipt">
      <SubmissionReceipt {...receipt} />
    </SiteFrame>
  );
}
