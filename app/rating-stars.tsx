import { hackathonConfig } from "@/hackathon.config";
import type { ProjectScore } from "./use-judging";

const criteria = hackathonConfig.criteria.map(({ label }) => label);
const ratings = [1, 2, 3, 4, 5];

export function RatingStars({
  projectId, scores, finalRound, disabled, onRate,
}: {
  projectId: string;
  scores: ProjectScore | undefined;
  finalRound: boolean;
  disabled: boolean;
  onRate: (criterion: number, score: number) => void;
}) {
  const rows = finalRound ? ["Final score"] : criteria;
  const selected = finalRound ? [typeof scores === "number" ? scores : null] : Array.isArray(scores) ? scores : [];
  return (
    <div className="rating-grid">
      {rows.map((criterion, index) => (
        <fieldset className="rating-criterion" key={index} disabled={disabled}>
          <legend>{criterion}</legend>
          <div className="rating-stars">
            {ratings.map((score) => (
              <label className="rating-option" key={score}>
                <input
                  type="radio"
                  name={`rating-${projectId}-${index}`}
                  aria-label={`${score} ${score === 1 ? "star" : "stars"}`}
                  checked={selected[index] === score}
                  onChange={() => onRate(index, score)}
                />
                <span className={score <= (selected[index] ?? 0) ? "rated" : undefined}>
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m12 2.8 2.82 5.72 6.31.92-4.57 4.46 1.08 6.29L12 17.22l-5.64 2.97 1.08-6.29-4.57-4.46 6.31-.92z" />
                  </svg>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
