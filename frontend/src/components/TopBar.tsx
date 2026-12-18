import { useRef } from "react";
import { Upload, FileText } from "lucide-react";
import type { DocumentMetadata, HealthStatus } from "../types";

interface TopBarProps {
  doc: DocumentMetadata | null;
  health: HealthStatus | null;
  uploading: boolean;
  onUploadFile: (file: File) => void;
  onUseSample: () => void;
}

export function TopBar({
  doc,
  health,
  uploading,
  onUploadFile,
  onUseSample,
}: TopBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isCustomDoc = doc !== null && doc.doc_id !== "sample";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = "";
    }
  };

  const modelReady = health?.model_loaded ?? false;
  const backendReachable = health !== null;

  return (
    <header className="h-[52px] shrink-0 border-b border-[#1F2028] bg-[#0F1014] px-4 flex items-center justify-between gap-4 select-none">
      {/* Left: Brand + Active document pill */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#6366F1]" />
          <span className="text-[14px] font-semibold tracking-tight text-[#F4F4F5]">
            ChunkLens
          </span>
        </div>

        <span className="text-[#1F2028]">/</span>

        {doc ? (
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 rounded-md border border-[#1F2028] bg-[#09090B] px-2.5 py-1 text-[12px] font-mono text-[#8B8D98] truncate max-w-[320px]">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#5E606E]" />
              <span className="truncate text-[#F4F4F5]">{doc.filename}</span>
              <span className="text-[#5E606E]">·</span>
              <span className="shrink-0">
                {doc.page_count} {doc.page_count === 1 ? "page" : "pages"}
              </span>
            </div>

            {isCustomDoc && (
              <button
                type="button"
                onClick={onUseSample}
                className="text-[12px] text-[#8B8D98] hover:text-[#F4F4F5] underline underline-offset-4 decoration-[#1F2028] hover:decoration-[#6366F1] transition-colors shrink-0"
              >
                Use sample
              </button>
            )}
          </div>
        ) : (
          <span className="text-[12px] font-mono text-[#5E606E]">
            Loading document...
          </span>
        )}
      </div>

      {/* Right: Model status + Upload PDF button */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-[#8B8D98]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              !backendReachable
                ? "bg-amber-500/80 animate-pulse"
                : modelReady
                ? "bg-emerald-400"
                : "bg-[#6366F1] animate-pulse"
            }`}
          />
          <span>
            {!backendReachable
              ? "Connecting API..."
              : modelReady
              ? "all-MiniLM-L6-v2 ready"
              : "Loading MiniLM..."}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md"
          className="hidden"
          onChange={handleFileChange}
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2028] bg-[#161820] hover:border-[#6366F1]/70 hover:bg-[#6366F1]/10 px-3 py-1.5 text-[12px] font-medium text-[#F4F4F5] transition-colors disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5 text-[#6366F1]" />
          <span>{uploading ? "Parsing..." : "Upload PDF"}</span>
        </button>
      </div>
    </header>
  );
}
