import { useState } from "react";
import { Check, Copy, Upload } from "lucide-react";
import type { ChunkItem, StrategyName } from "../types";

interface ReadingCanvasProps {
  chunks: ChunkItem[];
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
    ? "bg-[#6366F1]/25 text-[#F4F4F5] underline decoration-[#6366F1] decoration-1 underline-offset-2 rounded-[2px] px-0.5 -mx-0.5"
    : "bg-[#6366F1]/10 text-[#E4E4E7] underline decoration-[#6366F1]/50 decoration-1 underline-offset-2 rounded-[2px]";

  const suffixClass = highlightSuffixStrong
    ? "bg-[#6366F1]/25 text-[#F4F4F5] underline decoration-[#6366F1] decoration-1 underline-offset-2 rounded-[2px] px-0.5 -mx-0.5"
    : "bg-[#6366F1]/10 text-[#E4E4E7] underline decoration-[#6366F1]/50 decoration-1 underline-offset-2 rounded-[2px]";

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
  strategy,
  loading,
  error,
  showOverlaps,
  onToggleOverlaps,
  onUploadFile,
}: ReadingCanvasProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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

  const renderSingleChunkCard = (
    chunk: ChunkItem,
    indented = false
  ) => {
    const isSelected = selectedId === chunk.id;
    const prevId = prevChunkIdById.get(chunk.id);
    const nextId = nextChunkIdById.get(chunk.id);

    // Clicking a chunk highlights its shared overlap in adjacent chunks too
    const highlightPrefixStrong =
      isSelected || (prevId !== undefined && selectedId === prevId);
    const highlightSuffixStrong =
      isSelected || (nextId !== undefined && selectedId === nextId);

    const suffixOverlap = suffixOverlapById.get(chunk.id) ?? "";

    return (
      <div key={chunk.id} className={indented ? "ml-5" : ""}>
        {/* Subtle divider for overlap or semantic boundary */}
        {chunk.boundary_similarity !== null && (
          <div className="my-2.5 flex items-center gap-2 select-none">
            <div className="h-px flex-1 bg-[#1F2028]" />
            <span className="font-mono text-[10px] text-[#8B8D98] px-2 py-0.5 rounded border border-[#1F2028] bg-[#0F1014]">
              boundary similarity:{" "}
              <span className="text-[#6366F1]">
                {chunk.boundary_similarity.toFixed(2)}
              </span>
            </span>
            <div className="h-px flex-1 bg-[#1F2028]" />
          </div>
        )}

        {showOverlaps && chunk.overlap_chars > 0 && (
          <div className="my-2 flex items-center gap-2 select-none">
            <div className="h-px flex-1 bg-[#1F2028]/70" />
            <span className="font-mono text-[10px] text-[#5E606E]">
              Overlap: {chunk.overlap_tokens} tokens / {chunk.overlap_chars} chars
            </span>
            <div className="h-px flex-1 bg-[#1F2028]/70" />
          </div>
        )}

        <article
          onClick={() =>
            setSelectedId((prev) => (prev === chunk.id ? null : chunk.id))
          }
          className={`group cursor-pointer rounded-r-md border-l-2 pl-4 pr-3 py-2.5 transition-colors ${
            isSelected
              ? "border-[#6366F1] bg-[rgba(99,102,241,0.10)]"
              : "border-[#272935] hover:border-[#3B3E52] bg-transparent hover:bg-[#0F1014]/60"
          }`}
        >
          {/* Compact monospace header */}
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[#5E606E]">
            <span
              className={
                isSelected
                  ? "text-[#6366F1] font-medium"
                  : "text-[#8B8D98] group-hover:text-[#F4F4F5]"
              }
            >
              {chunk.id}
            </span>
            <span>·</span>
            <span>p. {chunk.page}</span>
            <span>·</span>
            <span>{chunk.token_count} tokens</span>
            <span>·</span>
            <span>{chunk.char_count} chars</span>

            {chunk.role && (
              <span className="ml-1 rounded border border-[#1F2028] bg-[#0F1014] px-1.5 py-0.2 text-[10px] text-[#8B8D98]">
                {chunk.role}
              </span>
            )}

            {chunk.parent_id && chunk.role === "child" && (
              <span className="text-[10px] text-[#5E606E]">
                ↳ {chunk.parent_id}
              </span>
            )}

            {chunk.heading && (
              <span className="ml-1 max-w-[260px] truncate rounded border border-[#1F2028] bg-[#0F1014] px-1.5 py-0.2 text-[10px] text-[#8B8D98]">
                {chunk.heading}
              </span>
            )}
          </div>

          {/* Chunk prose */}
          <p className="whitespace-pre-wrap text-[14px] leading-[1.7] text-[#E4E4E7]">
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
              className={`rounded-r-md border-l-2 pl-4 py-2 transition-colors ${
                isParentSelected
                  ? "border-[#6366F1] bg-[rgba(99,102,241,0.06)]"
                  : "border-[#2A2D3D]"
              }`}
            >
              <div
                onClick={() =>
                  setSelectedId((prev) =>
                    prev === parent.id ? null : parent.id
                  )
                }
                className="mb-3 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#5E606E] cursor-pointer select-none"
              >
                <span className="text-[#F4F4F5] font-medium">{parent.id}</span>
                <span className="rounded border border-[#6366F1]/40 bg-[#6366F1]/10 px-1.5 py-0.2 text-[10px] text-[#A5B4FC]">
                  parent
                </span>
                <span>·</span>
                <span>p. {parent.page}</span>
                <span>·</span>
                <span>{parent.token_count} tokens</span>
                <span>·</span>
                <span>{parent.char_count} chars</span>
                <span>·</span>
                <span>{children.length} children</span>
              </div>

              <div className="space-y-3">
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
      className="relative flex-1 h-full overflow-y-auto bg-[#09090B]"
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
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-[#6366F1] bg-[#0F1014] px-8 py-6">
            <Upload className="h-6 w-6 text-[#6366F1]" />
            <p className="text-[13px] font-medium text-[#F4F4F5]">
              Drop PDF, TXT, or Markdown file
            </p>
            <p className="font-mono text-[11px] text-[#5E606E]">
              Parsed locally via PyMuPDF
            </p>
          </div>
        </div>
      )}

      {/* Top-right unobtrusive utility bar */}
      <div className="sticky top-0 z-10 flex items-center justify-end gap-2 bg-[#09090B]/90 backdrop-blur-sm px-6 py-2.5 border-b border-[#1F2028]/60">
        <button
          type="button"
          onClick={onToggleOverlaps}
          className={`rounded px-2 py-1 font-mono text-[11px] border transition-colors ${
            showOverlaps
              ? "border-[#6366F1]/50 bg-[#6366F1]/10 text-[#F4F4F5]"
              : "border-[#1F2028] bg-transparent text-[#5E606E] hover:text-[#8B8D98]"
          }`}
        >
          Show Overlaps
        </button>

        <button
          type="button"
          onClick={handleCopyJson}
          disabled={chunks.length === 0}
          className="inline-flex items-center gap-1.5 rounded border border-[#1F2028] bg-transparent hover:border-[#2F313E] px-2 py-1 font-mono text-[11px] text-[#8B8D98] hover:text-[#F4F4F5] transition-colors disabled:opacity-40"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy JSON</span>
            </>
          )}
        </button>
      </div>

      {/* Main reading column */}
      <div className="mx-auto max-w-[780px] px-6 py-7">
        {error && (
          <div className="mb-6 rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200">
            {error}
          </div>
        )}

        {!error && chunks.length === 0 && !loading && (
          <div className="py-16 text-center font-mono text-[12px] text-[#5E606E]">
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
