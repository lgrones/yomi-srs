import { useState, type FormEvent } from "react";
import type { Subject } from "../shared/types.ts";
import { api } from "./api.ts";
import { Note } from "./Note.tsx";
import { Ruby } from "./Ruby.tsx";
import { Mnemonic, WaniKaniPanel } from "./WaniKani.tsx";

/** Everything known about an item: used in lessons and after answering in a quiz. */
export function SubjectInfo({ subject, onSynonymAdded }: { subject: Subject; onSynonymAdded?: (text: string) => void }) {
  return (
    <div className="info">
      <section>
        <h3>Meaning</h3>
        <p className="primary">{subject.meanings[0]}</p>
        {subject.vocab ? (
          <ol className="senses">
            {subject.vocab.senses.map((sense, i) => (
              <li key={i}>
                {sense.partsOfSpeech.length > 0 && <span className="pos">{sense.partsOfSpeech.join(", ")}</span>}
                {sense.glosses.join("; ")}
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">{subject.meanings.slice(1).join(", ")}</p>
        )}
        {subject.story && <StoryText text={subject.story.meaning} />}
        <Synonyms subject={subject} onAdded={onSynonymAdded} />
        <Note subject={subject} kind="meaning" />
      </section>

      {subject.kanji && (
        <section>
          <h3>Readings</h3>
          <dl className="readings">
            <dt>On'yomi</dt>
            <dd lang="ja">{subject.kanji.onyomi.join("、") || "–"}</dd>
            <dt>Kun'yomi</dt>
            <dd lang="ja">{subject.kanji.kunyomi.join("、") || "–"}</dd>
          </dl>
          {subject.story?.reading && <StoryText text={subject.story.reading} />}
          <Note subject={subject} kind="reading" />
          {subject.kanji.usedIn.length > 0 && (
            <>
              <h3>Unlocks</h3>
              <p lang="ja" className="used-in">
                {subject.kanji.usedIn.map((word) => (
                  <span key={word} className="chip vocab">
                    {word}
                  </span>
                ))}
              </p>
            </>
          )}
        </section>
      )}

      {subject.vocab && (
        <section>
          {subject.readings.length > 0 && (
            <>
              <h3>Reading</h3>
              <p lang="ja" className="primary">
                {subject.readings.join("、")}
              </p>
              {subject.story?.reading && <StoryText text={subject.story.reading} />}
              <Note subject={subject} kind="reading" />
            </>
          )}
          {subject.vocab.sentence.length > 0 && <Sentence subject={subject} />}
          {subject.vocab.lockedBy.length > 0 && (
            <p className="muted">
              Uses{" "}
              {subject.vocab.lockedBy.map((char) => (
                <span key={char} lang="ja" className="chip kanji">
                  {char}
                </span>
              ))}
            </p>
          )}
        </section>
      )}

      {subject.wanikani && <WaniKaniPanel info={subject.wanikani} />}
    </div>
  );
}

function StoryText({ text }: { text: string }) {
  return (
    <div className="story">
      <Mnemonic text={text} />
    </div>
  );
}

function Sentence({ subject }: { subject: Subject }) {
  const [furigana, setFurigana] = useState(false);
  const vocab = subject.vocab!;
  return (
    <>
      <h3>
        Context{" "}
        <button type="button" className="link" onClick={() => setFurigana(!furigana)}>
          {furigana ? "hide furigana" : "furigana"}
        </button>
      </h3>
      <p lang="ja" className="sentence">
        {furigana && vocab.sentenceFurigana.length > 0 ? <Ruby segments={vocab.sentenceFurigana} /> : <Ruby segments={vocab.sentence} />}
      </p>
    </>
  );
}

function Synonyms({ subject, onAdded }: { subject: Subject; onAdded?: (text: string) => void }) {
  const [synonyms, setSynonyms] = useState(subject.synonyms);
  const [draft, setDraft] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    await api.addSynonym(subject.id, text);
    setSynonyms([...synonyms, text]);
    setDraft("");
    onAdded?.(text);
  }

  return (
    <form className="synonyms" onSubmit={add}>
      {synonyms.map((s) => (
        <span key={s} className="chip">
          {s}
        </span>
      ))}
      <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="+ synonym" aria-label="Add a synonym" />
    </form>
  );
}
