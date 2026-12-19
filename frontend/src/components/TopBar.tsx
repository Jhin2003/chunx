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
    <header className="h-[56px] shrink-0 border-b border-[#252936] bg-[#161922] px-5 flex items-center justify-between gap-4 select-none">
      {/* Left: Brand + Active document pill */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#818CF8] shadow-[0_0_8px_rgba(129,140,248,0.6)]" />
          <span className="text-[16px] font-semibold tracking-tight text-[#F8FAFC]">
            chunx
          </span>
        </div>

        <span className="text-[#3A4054]">/</span>

        {doc ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-2 rounded-lg border border-[#282D3B] bg-[#111318] px-3 py-1.5 text-[12px] font-mono text-[#9CA3B8] truncate max-w-[340px]">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#818CF8]" />
              <span className="truncate text-[#F1F3F7]">{doc.filename}</span>
              <span className="text-[#4B5268]">·</span>
              <span className="shrink-0 text-[#B4BAC8]">
                {doc.page_count} {doc.page_count === 1 ? "page" : "pages"}
              </span>
            </div>

            {isCustomDoc && (
              <button
                type="button"
                onClick={onUseSample}
                className="text-[12px] text-[#9CA3B8] hover:text-[#F8FAFC] underline underline-offset-4 decoration-[#3A4054] hover:decoration-[#818CF8] transition-colors shrink-0"
              >
                Use sample
              </button>
            )}
          </div>
        ) : (
          <span className="text-[12px] font-mono text-[#8890A4]">
            Loading document...
          </span>
        )}
      </div>

      {/* Right: Model status + Upload PDF button */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="hidden sm:flex items-center gap-2 rounded-full border border-[#252936] bg-[#111318] px-3 py-1 text-[11px] font-mono text-[#B4BAC8]">
          <span
            className={`h-2 w-2 rounded-full ${
              !backendReachable
                ? "bg-amber-400 animate-pulse"
                : modelReady
                ? "bg-emerald-400"
                : "bg-[#818CF8] animate-pulse"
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
          className="inline-flex items-center gap-2 rounded-lg border border-[#32384A] bg-[#1E2230] hover:border-[#818CF8]/70 hover:bg-[#818CF8]/15 px-3.5 py-1.5 text-[12px] font-medium text-[#F8FAFC] transition-colors disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5 text-[#818CF8]" />
          <span>{uploading ? "Parsing..." : "Upload File"}</span>
        </button>
      </div>
    </header>
  );
}
