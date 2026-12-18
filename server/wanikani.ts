import { readFileSync } from "node:fs";

const API = "https://api.wanikani.com/v2/";
const TOKEN_FILE = new URL("../data/wanikani.token", import.meta.url);

/** A personal access token in data/wanikani.token turns the WaniKani integration on. */
export function readToken(): string | null {
  try {
    return readFileSync(TOKEN_FILE, "utf8").trim() || null;
  } catch {
    return null;
  }
}

export interface WkSubject {
  id: number;
  object: "radical" | "kanji" | "vocabulary" | "kana_vocabulary";
  data: {
    level: number;
    hidden_at: string | null;
    document_url: string;
    characters: string | null;
    meanings: { meaning: string; primary: boolean }[];
    readings?: { reading: string; primary: boolean; type?: "onyomi" | "kunyomi" | "nanori" }[];
    component_subject_ids?: number[];
    meaning_mnemonic: string;
    meaning_hint?: string | null;
    reading_mnemonic?: string;
    reading_hint?: string | null;
  };
}

interface Collection<T> {
  data: T[];
  data_updated_at: string | null;
  pages: { next_url: string | null };
}

async function get<T>(token: string, url: string): Promise<T> {
  for (;;) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, "Wanikani-Revision": "20170710" } });
    if (response.status === 429) {
      const reset = Number(response.headers.get("RateLimit-Reset")) * 1000;
      await new Promise((resolve) => setTimeout(resolve, Math.max(1000, reset - Date.now())));
      continue;
    }
    if (!response.ok) throw new Error("WaniKani API request failed", { cause: { url, status: response.status } });
    return (await response.json()) as T;
  }
}

/** 60 with a subscription, 3 without. The API terms say apps must not show content above it. */
export async function fetchMaxLevel(token: string): Promise<number> {
  const user = await get<{ data: { subscription: { max_level_granted: number } } }>(token, `${API}user`);
  return user.data.subscription.max_level_granted;
}

/** Every radical, kanji and vocab subject, or only those changed since `updatedAfter`. */
export async function fetchSubjects(
  token: string,
  updatedAfter: string | null,
): Promise<{ subjects: WkSubject[]; updatedAt: string | null }> {
  const subjects: WkSubject[] = [];
  let url: string | null =
    `${API}subjects?types=radical,kanji,vocabulary,kana_vocabulary` + (updatedAfter ? `&updated_after=${updatedAfter}` : "");
  let updatedAt: string | null = null;
  while (url) {
    const page: Collection<WkSubject> = await get(token, url);
    subjects.push(...page.data);
    updatedAt ??= page.data_updated_at;
    url = page.pages.next_url;
  }
  return { subjects, updatedAt };
}
