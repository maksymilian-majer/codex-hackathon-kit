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
  options, places, savedIds, ranked, disabled, onChange,
}: {
  options: Finalist[];
  places: string[];
  savedIds: string[];
  ranked: boolean;
  disabled: boolean;
  onChange: (place: number, id: string) => void;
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
      <p>Choose one finalist for each place. Choosing a finalist already on the podium swaps their places.</p>
      <div className="podium-fields">
        {podiumLabels.map((label, index) => (
          <label key={label}>
            <span>{label}</span>
            <select value={places[index] ?? ""} disabled={disabled || options.length === 0}
              onChange={(event) => onChange(index, event.target.value)}>
              <option value="">Choose a finalist</option>
              {options.map(({ id, project }) => <option key={id} value={id}>{project}</option>)}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
