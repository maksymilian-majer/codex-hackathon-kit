import { galleryPageData } from "../api/gallery/store";
import { requireChatGPTUser } from "../chatgpt-auth";
import { ProjectGallery } from "../project-gallery";
import { PublishedPodium } from "../published-podium";
import { roleFor } from "../roles";
import { SiteFrame } from "../site-frame";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireChatGPTUser("/gallery");
  const { open, projects, winners } = await galleryPageData();
  return (
    <SiteFrame role={roleFor(user.email)} screen="gallery">
      <PublishedPodium winners={winners} />
      {open ? <ProjectGallery projects={projects} /> : (
        <div className="card gallery-empty">
          <h2>The project gallery opens after the submission deadline</h2>
        </div>
      )}
    </SiteFrame>
  );
}
