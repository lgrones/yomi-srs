import { STAGE_GROUPS, type StageGroup } from "../../shared/srs.ts";
import type { KanjiProgress, StageSpread } from "../../shared/types.ts";

const STAGE_LABELS: Record<StageGroup, string> = {
  apprentice: "Apprentice",
  guru: "Guru",
  master: "Master",
  enlightened: "Enlightened",
  burned: "Burned",
};

/** Stands in for WaniKani's Level Progress: the kanji items standing between you and your locked words. */
export function KanjiProgressWidget({ progress }: { progress: KanjiProgress }) {
  const remaining = progress.total - progress.passed;
  const share = progress.total === 0 ? 1 : progress.passed / progress.total;
  return (
    <section className="widget kanji-progress">
      <header className="widget-head">
        <h3>Kanji Progress</h3>
        <span className="muted">
          {progress.passed}/{progress.total} Guru'd
        </span>
      </header>
      <p className="muted">Kanji in your words that WaniKani doesn't teach. Each one unlocks the words that use it.</p>
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.passed}>
        <span style={{ width: `${share * 100}%` }} />
      </div>
      <p className="progress-note">
        {remaining === 0 ? (
          "Every kanji item is Guru'd."
        ) : (
          <>
            Guru <strong>{remaining} more kanji</strong> to unlock the last{" "}
            <strong>
              {progress.lockedWords} {progress.lockedWords === 1 ? "word" : "words"}
            </strong>
            .
          </>
        )}
      </p>
    </section>
  );
}

export function ItemSpread({ spread }: { spread: Record<StageGroup, StageSpread> }) {
  return (
    <section className="widget item-spread">
      <header className="widget-head">
        <h3>Item Spread</h3>
        <span className="legend">
          <span className="legend-dot kanji" /> Kanji
          <span className="legend-dot vocab" /> Vocabulary
        </span>
      </header>
      <table>
        <tbody>
          {STAGE_GROUPS.map((group) => (
            <tr key={group}>
              <th scope="row">
                <span className={`stage-dot ${group}`} aria-hidden />
                {STAGE_LABELS[group]}
              </th>
              <td>
                <span className="spread-pill kanji">{spread[group].kanji}</span>
              </td>
              <td>
                <span className="spread-pill vocab">{spread[group].vocab}</span>
              </td>
              <td>
                <span className="spread-pill total">{spread[group].kanji + spread[group].vocab}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
