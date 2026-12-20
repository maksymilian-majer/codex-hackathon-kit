import { hackathonConfig } from "@/hackathon.config";
import type { GalleryWinner } from "./api/gallery/projection";
import { webUrl } from "./review-links";
import { podiumLabel } from "./winner-podium";

const medals = [
  { face: "#f5c34b", rim: "#a16b12", numeral: "M14 22l2-1.6v8m-2.2 0h4.4" },
  { face: "#d5dce7", rim: "#6b778b", numeral: "M13.5 22.4c.3-2.8 5-2.7 5 .1 0 1.8-3.1 3.7-5 5.9h5.2" },
  { face: "#dc9a71", rim: "#885133", numeral: "M13.7 21.6c1.7-1.9 4.9-1.3 4.9.9 0 1.1-1 1.8-2.6 1.8 1.7 0 2.8.8 2.8 1.9 0 2.4-3.5 3.1-5.2 1.2" },
];

function Medal({ place }: { place: number }) {
  const medal = medals[place - 1];
  if (!medal) return null;
  const { face, rim, numeral } = medal;
  return (
    <svg className="published-medal" width="26" height="30" viewBox="0 0 32 36" aria-hidden="true" focusable="false">
      <path d="M5 2h7l9 15h-7z" fill="#4266d0" />
      <path d="M20 2h7l-9 15h-7z" fill="#bf415c" />
      <circle cx="16" cy="24" r="10" fill={face} stroke={rim} strokeWidth="1.5" />
      <circle cx="16" cy="24" r="7.5" fill="none" stroke={rim} strokeOpacity=".55" />
      <path d={numeral} fill="none" stroke="#382a26" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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
              <h3 className="published-project">
                {place && <Medal place={place} />}
                {demo ? <a href={demo} target="_blank" rel="noopener noreferrer">{project}</a> : <span>{project}</span>}
              </h3>
              {(prize?.amount || prize?.detail) && (
                <p className="published-prize">
                  {prize.amount && <strong>{prize.amount}</strong>}
                  {prize.detail && <span>{prize.detail}</span>}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {perks.length > 0 && (
        <div className="published-perks">
          <p>{ordered.every(({ place }) => place) ? "Each place also includes" : "Each winner also receives"}</p>
          <ul>{perks.map((perk, index) => <li key={index}>{perk}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
