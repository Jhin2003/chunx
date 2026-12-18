import type {
  ChunkResponse,
  DocumentMetadata,
  HealthStatus,
  StrategyName,
} from "./types";

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
  } catch {
    // ignore JSON parse failure
  }
  return `Request failed with status ${res.status}`;
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch("/api/health");
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchSampleDocument(): Promise<DocumentMetadata> {
  const res = await fetch("/api/documents/sample");
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function uploadDocument(file: File): Promise<DocumentMetadata> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/documents/upload", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchChunks(
  docId: string,
  strategy: StrategyName,
  params: Record<string, unknown>,
  signal?: AbortSignal
): Promise<ChunkResponse> {
  const res = await fetch("/api/chunk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ doc_id: docId, strategy, params }),
    signal,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}
