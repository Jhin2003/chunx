import { useState } from "react";
import { Check, Copy, Upload } from "lucide-react";
import type { ChunkItem, ChunkMetrics, StrategyName } from "../types";

interface ReadingCanvasProps {
  chunks: ChunkItem[];
  metrics: ChunkMetrics | null;
  strategy: StrategyName;
  loading: boolean;
  error: string | null;
  showOverlaps: boolean;
  onToggleOverlaps: () => void;
  onUploadFile: (file: File) => void;
}

function renderChunkTextWithOverlaps(
  text: string,
  prefixOverlap: string,
  suffixOverlap: string,
  showOverlaps: boolean,
  highlightPrefixStrong: boolean,
  highlightSuffixStrong: boolean
) {
  if (!showOverlaps || (!prefixOverlap && !suffixOverlap)) {
    return <span>{text}</span>;
  }

  const hasPrefix = prefixOverlap.length > 0 && text.startsWith(prefixOverlap);
  const hasSuffix = suffixOverlap.length > 0 && text.endsWith(suffixOverlap);

  const prefixLen = hasPrefix ? prefixOverlap.length : 0;
  const suffixStart = hasSuffix
    ? Math.max(prefixLen, text.length - suffixOverlap.length)
    : text.length;

  const prefixPart = text.slice(0, prefixLen);
  const middlePart = text.slice(prefixLen, suffixStart);
  const suffixPart = text.slice(suffixStart);

  const prefixClass = highlightPrefixStrong
    ? "bg-[#818CF8]/30 text-[#F8FAFC] underline decoration-[#818CF8] decoration-2 underline-offset-4 rounded px-0.5 -mx-0.5"
    : "bg-[#818CF8]/15 text-[#E8ECF4] underline decoration-[#818CF8]/55 decoration-1 underline-offset-4 rounded";

  const suffixClass = highlightSuffixStrong
    ? "bg-[#818CF8]/30 text-[#F8FAFC] underline decoration-[#818CF8] decoration-2 underline-offset-4 rounded px-0.5 -mx-0.5"
    : "bg-[#818CF8]/15 text-[#E8ECF4] underline decoration-[#818CF8]/55 decoration-1 underline-offset-4 rounded";

  return (
    <>
      {prefixPart && <span className={prefixClass}>{prefixPart}</span>}
      {middlePart && <span>{middlePart}</span>}
      {suffixPart && <span className={suffixClass}>{suffixPart}</span>}
    </>
  );
}

export function ReadingCanvas({
  chunks,
  metrics,
  strategy,
  loading,
  error,
  showOverlaps,
  onToggleOverlaps,
  onUploadFile,
}: ReadingCanvasProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedChunkId, setCopiedChunkId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(chunks, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const handleCopySingleChunk = async (
    e: React.MouseEvent,
    chunk: ChunkItem
  ) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(chunk.text);
      setCopiedChunkId(chunk.id);
      window.setTimeout(() => {
        setCopiedChunkId((curr) => (curr === chunk.id ? null : curr));
      }, 1400);
    } catch {
      // clipboard unavailable
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  // Precompute suffix overlap from next sibling chunk (skip parent chunks)
  const suffixOverlapById = new Map<string, string>();
  const prevChunkIdById = new Map<string, string>();
  const nextChunkIdById = new Map<string, string>();

  const nonParentChunks = chunks.filter((c) => c.role !== "parent");
  for (let i = 0; i < nonParentChunks.length; i++) {
    const curr = nonParentChunks[i];
    const next = nonParentChunks[i + 1];
    if (next) {
      nextChunkIdById.set(curr.id, next.id);
      prevChunkIdById.set(next.id, curr.id);
      if (next.overlap_text) {
        suffixOverlapById.set(curr.id, next.overlap_text);
      }
    }
  }

  const isNestedHierarchical =
    strategy === "hierarchical" && chunks.some((c) => c.role === "parent");

  const renderSingleChunkCard = (chunk: ChunkItem, indented = false) => {
    const isSelected = selectedId === chunk.id;
    const prevId = prevChunkIdById.get(chunk.id);
    const nextId = nextChunkIdById.get(chunk.id);

    // Clicking a chunk highlights its shared overlap in adjacent chunks too
    const highlightPrefixStrong =
      isSelected || (prevId !== undefined && selectedId === prevId);
    const highlightSuffixStrong =
      isSelected || (nextId !== undefined && selectedId === nextId);

    const suffixOverlap = suffixOverlapById.get(chunk.id) ?? "";
    const isChunkCopied = copiedChunkId === chunk.id;

    return (
      <div key={chunk.id} className={indented ? "ml-5" : ""}>
        {/* Semantic boundary divider */}
        {chunk.boundary_similarity !== null && (
          <div className="my-3.5 flex items-center gap-3 select-none">
            <div className="h-px flex-1 bg-[#262B3A]" />
            <span className="font-mono text-[11px] text-[#B4BAC8] px-2.5 py-1 rounded-full border border-[#2F3547] bg-[#181B25]">
              Boundary similarity:{" "}
              <span className="text-[#A5B4FC] font-medium">
                {chunk.boundary_similarity.toFixed(2)}
              </span>
            </span>
            <div className="h-px flex-1 bg-[#262B3A]" />
          </div>
        )}

        {/* Overlap divider */}
        {showOverlaps && chunk.overlap_chars > 0 && (
          <div className="my-3 flex items-center gap-3 select-none">
            <div className="h-px flex-1 bg-[#262B3A]/80" />
            <span className="font-mono text-[11px] text-[#A5B4FC] px-2.5 py-0.5 rounded-full bg-[#818CF8]/10 border border-[#818CF8]/25">
              Overlap with previous: {chunk.overlap_tokens} tokens ·{" "}
              {chunk.overlap_chars} chars
            </span>
            <div className="h-px flex-1 bg-[#262B3A]/80" />
          </div>
        )}

        <article
          onClick={() =>
            setSelectedId((prev) => (prev === chunk.id ? null : chunk.id))
          }
          className={`group cursor-pointer overflow-hidden rounded-xl border transition-all ${
            isSelected
              ? "border-[#818CF8]/70 bg-[#1B1F2E] shadow-[0_0_0_1px_rgba(129,140,248,0.25)]"
              : "border-[#262B3A] bg-[#161922] hover:border-[#363D52] hover:bg-[#191D28]"
          }`}
        >
          {/* Clear Chunk Info Header */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b ${
              isSelected
                ? "border-[#818CF8]/30 bg-[#818CF8]/10"
                : "border-[#232836] bg-[#1B1F2A]/75"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 font-mono text-[12px]">
              <span
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  isSelected
                    ? "bg-[#818CF8]/25 text-[#E0E7FF]"
                    : "bg-[#252A3B] text-[#E2E8F0]"
                }`}
              >
                {chunk.id}
              </span>

              <span className="rounded-md bg-[#111318]/80 border border-[#282D3B] px-2 py-0.5 text-[#CBD2E1]">
                Page {chunk.page}
              </span>

              <span className="rounded-md bg-[#111318]/80 border border-[#282D3B] px-2 py-0.5 text-[#CBD2E1]">
                <span className="text-[#F8FAFC] font-medium">
                  {chunk.token_count}
                </span>{" "}
                <span className="text-[#949CB0]">tokens</span>
              </span>

              <span className="rounded-md bg-[#111318]/80 border border-[#282D3B] px-2 py-0.5 text-[#CBD2E1]">
                <span className="text-[#F8FAFC] font-medium">
                  {chunk.char_count}
                </span>{" "}
                <span className="text-[#949CB0]">chars</span>
              </span>

              {chunk.role && (
                <span className="rounded-md border border-[#818CF8]/35 bg-[#818CF8]/12 px-2 py-0.5 text-[11px] text-[#C7D2FE]">
                  {chunk.role}
                </span>
              )}

              {chunk.parent_id && chunk.role === "child" && (
                <span className="text-[11px] text-[#9CA3B8]">
                  ↳ {chunk.parent_id}
                </span>
              )}

              {chunk.heading && (
                <span className="max-w-[280px] truncate rounded-md border border-[#2F3547] bg-[#13161E] px-2 py-0.5 text-[11px] text-[#C4CAD8]">
                  {chunk.heading}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => handleCopySingleChunk(e, chunk)}
              className="inline-flex items-center gap-1 rounded-md border border-transparent hover:border-[#32384A] hover:bg-[#111318]/80 px-2 py-1 font-mono text-[11px] text-[#8E96AB] hover:text-[#F8FAFC] transition-colors"
              title="Copy chunk text"
            >
              {isChunkCopied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Chunk prose */}
          <p className="px-5 py-4 whitespace-pre-wrap text-[15px] leading-[1.75] text-[#E6E9F0]">
            {renderChunkTextWithOverlaps(
              chunk.text,
              chunk.overlap_text,
              suffixOverlap,
              showOverlaps,
              highlightPrefixStrong,
              highlightSuffixStrong
            )}
          </p>
        </article>
      </div>
    );
  };

  const renderNestedHierarchical = () => {
    const parents = chunks.filter((c) => c.role === "parent");
    const childrenByParent = new Map<string, ChunkItem[]>();
    for (const c of chunks) {
      if (c.role === "child" && c.parent_id) {
        const list = childrenByParent.get(c.parent_id) ?? [];
        list.push(c);
        childrenByParent.set(c.parent_id, list);
      }
    }

    return (
      <div className="space-y-6">
        {parents.map((parent) => {
          const isParentSelected = selectedId === parent.id;
          const children = childrenByParent.get(parent.id) ?? [];
          return (
            <div
              key={parent.id}
              className={`rounded-xl border p-4 transition-colors ${
                isParentSelected
                  ? "border-[#818CF8]/60 bg-[#818CF8]/[0.06]"
                  : "border-[#2A3042] bg-[#141720]"
              }`}
            >
              <div
                onClick={() =>
                  setSelectedId((prev) =>
                    prev === parent.id ? null : parent.id
                  )
                }
                className="mb-4 flex flex-wrap items-center gap-2 font-mono text-[12px] cursor-pointer select-none"
              >
                <span className="rounded-md bg-[#252A3B] px-2 py-0.5 text-[#F8FAFC] font-semibold">
                  {parent.id}
                </span>
                <span className="rounded-md border border-[#818CF8]/40 bg-[#818CF8]/15 px-2 py-0.5 text-[11px] text-[#C7D2FE]">
                  parent
                </span>
                <span className="rounded-md border border-[#282D3B] bg-[#111318] px-2 py-0.5 text-[#CBD2E1]">
                  Page {parent.page}
                </span>
                <span className="rounded-md border border-[#282D3B] bg-[#111318] px-2 py-0.5 text-[#CBD2E1]">
                  {parent.token_count} tokens
                </span>
                <span className="rounded-md border border-[#282D3B] bg-[#111318] px-2 py-0.5 text-[#CBD2E1]">
                  {parent.char_count} chars
                </span>
                <span className="text-[#9CA3B8]">
                  · {children.length} {children.length === 1 ? "child" : "children"}
                </span>
              </div>

              <div className="space-y-3.5">
                {children.map((child) => renderSingleChunkCard(child, false))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <main
      className="relative flex-1 h-full overflow-y-auto bg-[#111318]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={handleDrop}
    >
      {/* Drag-and-drop overlay */}
      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[#111318]/85 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-[#818CF8] bg-[#161922] px-10 py-8">
            <Upload className="h-7 w-7 text-[#818CF8]" />
            <p className="text-[14px] font-medium text-[#F8FAFC]">
              Drop PDF, TXT, or Markdown file
            </p>
            <p className="font-mono text-[12px] text-[#8E96AB]">
              Parsed locally via PyMuPDF
            </p>
          </div>
        </div>
      )}

      {/* Sticky utility bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-[#111318]/92 backdrop-blur-md px-6 py-3 border-b border-[#232735]">
        <div className="flex items-center gap-2.5 font-mono text-[12px] text-[#9CA3B8]">
          {metrics ? (
            <>
              <span>
                <strong className="text-[#F8FAFC] font-medium">
                  {metrics.total_chunks}
                </strong>{" "}
                chunks
              </span>
              <span className="text-[#3A4054]">·</span>
              <span>
                <strong className="text-[#F8FAFC] font-medium">
                  {metrics.total_tokens.toLocaleString()}
                </strong>{" "}
                tokens
              </span>
              <span className="hidden md:inline text-[#3A4054]">·</span>
              <span className="hidden md:inline">
                avg{" "}
                <strong className="text-[#F8FAFC] font-medium">
                  {metrics.avg_chunk_size}
                </strong>{" "}
                tok/chunk
              </span>
            </>
          ) : (
            <span>Preparing chunks...</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleOverlaps}
            className={`rounded-lg px-3 py-1.5 font-mono text-[12px] border transition-colors ${
              showOverlaps
                ? "border-[#818CF8]/55 bg-[#818CF8]/15 text-[#F8FAFC]"
                : "border-[#2A2F3E] bg-[#161922] text-[#9CA3B8] hover:text-[#F8FAFC]"
            }`}
          >
            Show Overlaps
          </button>

          <button
            type="button"
            onClick={handleCopyJson}
            disabled={chunks.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2F3E] bg-[#161922] hover:border-[#3D4459] px-3 py-1.5 font-mono text-[12px] text-[#C4CAD8] hover:text-[#F8FAFC] transition-colors disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy JSON</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main reading column */}
      <div className="mx-auto max-w-[840px] px-6 py-7">
        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200">
            {error}
          </div>
        )}

        {!error && chunks.length === 0 && !loading && (
          <div className="py-16 text-center font-mono text-[13px] text-[#8E96AB]">
            No chunks generated for the current settings.
          </div>
        )}

        <div
          className={`transition-opacity duration-150 ${
            loading ? "opacity-60" : "opacity-100"
          }`}
        >
          {isNestedHierarchical ? (
            renderNestedHierarchical()
          ) : (
            <div className="space-y-4">
              {chunks.map((chunk) => renderSingleChunkCard(chunk, false))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
