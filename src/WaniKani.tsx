import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import type { WaniKaniEntry, WaniKaniInfo } from "../shared/types.ts";

const TAG = /<(\/?)(radical|kanji|vocabulary|reading|meaning|ja)>/g;

/** Renders WaniKani's mnemonic markup as highlighted spans, one paragraph per blank line. */
export function Mnemonic({ text }: { text: string }) {
  return (
    <div className="mnemonic">
      {text.split(/\r?\n\s*\r?\n/).map((paragraph, i) => {
        const parts: ReactNode[] = [];
        let tag: string | null = null;
        let last = 0;
        const push = (end: number) => {
          const chunk = paragraph.slice(last, end);
          if (!chunk) return;
          parts.push(
            tag ? (
              <mark key={parts.length} className={`wk-${tag}`} lang={tag === "ja" ? "ja" : undefined}>
                {chunk}
              </mark>
            ) : (
              chunk
            ),
          );
        };
        for (const match of paragraph.matchAll(TAG)) {
          push(match.index);
          tag = match[1] ? null : match[2];
          last = match.index + match[0].length;
        }
        push(paragraph.length);
        return <p key={i}>{parts}</p>;
      })}
    </div>
  );
}

const READING_TYPE = { onyomi: "on'yomi", kunyomi: "kun'yomi", nanori: "nanori" };

function Entry({ entry }: { entry: WaniKaniEntry }) {
  const primaryReadings = entry.readings.filter((r) => r.primary);
  const kind = entry.type === "kanji" ? "kanji" : "vocab";

  return (
    <details className="wk-entry">
      <summary>
        <span lang="ja" className={`chip ${kind}`}>
          {entry.characters}
        </span>
        <span className="wk-gist">
          <strong>{entry.meanings[0]}</strong>
          {primaryReadings.length > 0 && (
            <span lang="ja" className="wk-reading">
              {primaryReadings.map((r) => r.reading).join("、")}
            </span>
          )}
          {primaryReadings[0]?.type && <span className="muted wk-small">{READING_TYPE[primaryReadings[0].type]}</span>}
        </span>
        {entry.radicals.length > 0 && <span className="wk-radicals">{entry.radicals.join(" + ")}</span>}
      </summary>

      <div className="wk-body">
        {entry.meanings.length > 1 && <p className="muted">Also: {entry.meanings.slice(1).join(", ")}</p>}
        <h4>Meaning mnemonic</h4>
        <Mnemonic text={entry.meaningMnemonic} />
        {entry.meaningHint && (
          <div className="wk-hint">
            <Mnemonic text={entry.meaningHint} />
          </div>
        )}
        {entry.readingMnemonic && (
          <>
            <h4>Reading mnemonic</h4>
            <Mnemonic text={entry.readingMnemonic} />
          </>
        )}
        {entry.readingHint && (
          <div className="wk-hint">
            <Mnemonic text={entry.readingHint} />
          </div>
        )}
        <a href={entry.url} target="_blank" rel="noreferrer" className="wk-link">
          Level {entry.level} on WaniKani <ExternalLink size={14} aria-hidden />
        </a>
      </div>
    </details>
  );
}

/** The word's kanji (and the word itself, if WaniKani teaches it) with their mnemonics, folded by default. */
export function WaniKaniPanel({ info }: { info: WaniKaniInfo }) {
  return (
    <section className="wk">
      <h3>From WaniKani</h3>
      {info.vocab && <Entry entry={info.vocab} />}
      {info.kanji.map((entry) => (
        <Entry key={entry.characters} entry={entry} />
      ))}
    </section>
  );
}
