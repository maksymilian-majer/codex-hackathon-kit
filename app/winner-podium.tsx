import { hackathonConfig } from "@/hackathon.config";

const ordinalRules = new Intl.PluralRules("en", { type: "ordinal" });
const ordinalSuffixes = { one: "st", two: "nd", few: "rd", other: "th" } as const;

export function podiumLabel(place: number) {
  const ordinal = ordinalRules.select(place) as keyof typeof ordinalSuffixes;
  return `${place}${ordinalSuffixes[ordinal] ?? "th"} place`;
}

export const podiumLabels = Array.from({ length: hackathonConfig.winnerCount }, (_, index) => podiumLabel(index + 1));

type Finalist = { id: string; project: string };

export function WinnerPodium({
  options, places, savedIds, ranked, tied, disabled, onChange,
}: {
  options: Finalist[];
  places: string[];
  savedIds: string[];
  ranked: boolean;
  tied: boolean;
  disabled: boolean;
  onChange: (id: string, place: number | null) => void;
}) {
  const title = (id: string) => options.find((option) => option.id === id)?.project ?? "Project";

  return (
    <div className="winner-podium">
      {savedIds.length > 0 && (
        <div className="podium-readback">
          <p><strong>{ranked ? "Saved podium" : "Previously saved unranked picks"}</strong></p>
          {ranked ? (
            <dl>{savedIds.map((id, place) => <div key={id}><dt>{podiumLabel(place + 1)}</dt><dd>{title(id)}</dd></div>)}</dl>
          ) : (
            <ul>{savedIds.map(title).sort((a, b) => a.localeCompare(b)).map((project, index) => <li key={index}>{project}</li>)}</ul>
          )}
        </div>
      )}
      <p>Assign a place to each winner. Choose “Unplaced” to remove a place. Moving a finalist to an occupied place swaps the two finalists.</p>
      {tied && <p>Choose the order for tied finalists. Their judging scores stay unchanged.</p>}
      <div className="podium-fields">
        {options.map(({ id, project }) => {
          const place = places.indexOf(id);
          return (
            <label key={id}>
              <span>{project}</span>
              <select aria-label={`Podium place for ${project}`} value={place < 0 ? "" : place + 1} disabled={disabled}
                onChange={(event) => onChange(id, event.target.value ? Number(event.target.value) - 1 : null)}>
                <option value="">Unplaced</option>
                {podiumLabels.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
              </select>
            </label>
          );
        })}
      </div>
    </div>
  );
}
