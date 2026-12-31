import type { DashboardLists, ItemDetails, LessonAllowance, NoteKind, PracticeSet, ReviewResult, StoryStatus, Subject, Summary, SyncStatus } from "../shared/types.ts";

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Request failed", { cause: { path, status: response.status, body: await response.text() } });
  return (await response.json()) as T;
}

export const api = {
  summary: () => request<Summary>("/api/summary"),
  dashboard: () => request<DashboardLists>("/api/dashboard"),
  practice: (set: PracticeSet) => request<Subject[]>(`/api/practice/${set}`),
  item: (id: number) => request<ItemDetails>(`/api/subjects/${id}`),
  sync: () => request<SyncStatus>("/api/sync", {}),
  lessons: (limit: number) => request<{ subjects: Subject[]; allowance: LessonAllowance }>(`/api/lessons?limit=${limit}`),
  completeLessons: (ids: number[]) => request<{ ok: true }>("/api/lessons", { ids }),
  reviews: () => request<Subject[]>("/api/reviews"),
  submitReview: (subjectId: number, meaningWrong: number, readingWrong: number) =>
    request<ReviewResult>("/api/reviews", { subjectId, meaningWrong, readingWrong }),
  stories: () => request<StoryStatus>("/api/stories"),
  writeStories: (count: number) => request<StoryStatus>("/api/stories", { count }),
  saveNote: (subjectId: number, kind: NoteKind, text: string) =>
    request<{ ok: true }>(`/api/subjects/${subjectId}/notes`, { kind, text }),
  addSynonym: (subjectId: number, text: string) => request<{ ok: true }>(`/api/subjects/${subjectId}/synonyms`, { text }),
};
