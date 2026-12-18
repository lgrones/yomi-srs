const ANKI_CONNECT_URL = process.env.ANKI_CONNECT_URL ?? "http://127.0.0.1:8765";

export interface AnkiNote {
  noteId: number;
  modelName: string;
  mod: number;
  fields: Record<string, { value: string; order: number }>;
}

async function invoke<T>(action: string, params: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(ANKI_CONNECT_URL, {
      method: "POST",
      body: JSON.stringify({ action, version: 6, params }),
    });
  } catch (cause) {
    throw new Error("Anki is not reachable. Is Anki running with AnkiConnect?", { cause });
  }
  const body = (await response.json()) as { result: T; error: string | null };
  if (body.error) throw new Error("AnkiConnect refused the request", { cause: { action, error: body.error } });
  return body.result;
}

export async function fetchDeckNotes(deck: string): Promise<AnkiNote[]> {
  const ids = await invoke<number[]>("findNotes", { query: `deck:"${deck}"` });
  const notes: AnkiNote[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    notes.push(...(await invoke<AnkiNote[]>("notesInfo", { notes: ids.slice(i, i + 200) })));
  }
  return notes;
}
