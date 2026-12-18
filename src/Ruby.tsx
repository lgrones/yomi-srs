import type { Segment } from "../shared/types.ts";

export function Ruby({ segments, furigana = true }: { segments: Segment[]; furigana?: boolean }) {
  return (
    <>
      {segments.map((segment, i) => {
        const className = segment.highlight ? "highlight" : undefined;
        return segment.ruby && furigana ? (
          <ruby key={i} className={className}>
            {segment.text}
            <rt>{segment.ruby}</rt>
          </ruby>
        ) : (
          <span key={i} className={className}>
            {segment.text}
          </span>
        );
      })}
    </>
  );
}
