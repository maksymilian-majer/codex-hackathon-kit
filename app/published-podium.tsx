import { hackathonConfig } from "@/hackathon.config";
import type { GalleryWinner } from "./api/gallery/projection";
import { webUrl } from "./review-links";
import { podiumLabel } from "./winner-podium";

export function PublishedPodium({ winners }: { winners: GalleryWinner[] }) {
  if (!winners.length) return null;
  const ordered = [...winners].sort((a, b) =>
    (a.place ?? Infinity) - (b.place ?? Infinity) || a.project.localeCompare(b.project));
  const { common, perPlace } = hackathonConfig.winnerPrizes;
  const perks = common.filter(Boolean);

  return (
    <section className="winners" aria-labelledby="winners-title">
      <h2 id="winners-title">Hackathon winners</h2>
      <ul className="published-podium" role="list">
        {ordered.map(({ project, place, demoUrl }, index) => {
          const prize = place ? perPlace[place] : undefined;
          const demo = demoUrl && webUrl(demoUrl);
          return (
            <li key={index}>
              {place && <p className="published-place">{podiumLabel(place)}</p>}
              <h3 className="published-project">{project}</h3>
              {(prize?.amount || prize?.detail) && (
                <p className="published-prize">
                  {prize.amount && <strong>{prize.amount}</strong>}
                  {prize.detail && <span>{prize.detail}</span>}
                </p>
              )}
              {demo && <a className="gallery-demo" href={demo} target="_blank" rel="noopener noreferrer"
                aria-label={`Watch demo for ${project}`}>Watch demo</a>}
            </li>
          );
        })}
      </ul>
      {perks.length > 0 && (
        <div className="published-perks">
          <p>Each winner also receives</p>
          <ul>{perks.map((perk, index) => <li key={index}>{perk}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
