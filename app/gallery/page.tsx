import { listGalleryProjects, listGalleryWinners } from "../api/gallery/store";
import { requireChatGPTUser } from "../chatgpt-auth";
import { ProjectGallery } from "../project-gallery";
import { PublishedPodium } from "../published-podium";
import { roleFor } from "../roles";
import { SiteFrame } from "../site-frame";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireChatGPTUser("/gallery");
  const [projects, winners] = await Promise.all([listGalleryProjects(), listGalleryWinners()]);
  return (
    <SiteFrame role={roleFor(user.email)} screen="gallery">
      <PublishedPodium winners={winners} />
      <ProjectGallery projects={projects} />
    </SiteFrame>
  );
}
