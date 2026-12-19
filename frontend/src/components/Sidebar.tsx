import { RotateCcw, ChevronDown } from "lucide-react";
import {
  STRATEGIES,
  type ChunkMetrics,
  type StrategyName,
  type StrategyParamsMap,
} from "../types";
import {
  PillToggle,
  SeparatorChips,
  SliderInput,
  SwitchRow,
} from "./Controls";

interface SidebarProps {
  strategy: StrategyName;
  params: StrategyParamsMap;
  metrics: ChunkMetrics | null;
  computeMs: number | null;
  loading: boolean;
  onStrategyChange: (next: StrategyName) => void;
  onUpdateParams: <K extends StrategyName>(
    strategy: K,
    patch: Partial<StrategyParamsMap[K]>
  ) => void;
  onResetDefaults: () => void;
}

export function Sidebar({
  strategy,
  params,
  metrics,
  computeMs,
  loading,
  onStrategyChange,
  onUpdateParams,
  onResetDefaults,
}: SidebarProps) {
  const activeMeta = STRATEGIES.find((s) => s.id === strategy) ?? STRATEGIES[0];

  const renderSettings = () => {
    switch (strategy) {
      case "fixed": {
        const p = params.fixed;
        const maxSize = p.unit === "words" ? 500 : 3000;
        const minSize = p.unit === "words" ? 15 : 60;
        const step = p.unit === "words" ? 5 : 25;
        return (
          <div className="space-y-4">
            <PillToggle
              label="Unit"
              value={p.unit}
              options={[
                { value: "chars", label: "chars" },
                { value: "words", label: "words" },
              ]}
              onChange={(unit) => {
                const nextSize = unit === "words" ? 80 : 450;
                onUpdateParams("fixed", {
                  unit,
                  chunk_size: nextSize,
                  overlap: Math.min(p.overlap, nextSize - 1),
                });
              }}
            />
            <SliderInput
              label="Chunk Size"
              value={p.chunk_size}
              min={minSize}
              max={maxSize}
              step={step}
              suffix={p.unit}
              onChange={(chunk_size) =>
                onUpdateParams("fixed", {
                  chunk_size,
                  overlap: Math.min(p.overlap, Math.max(0, chunk_size - 1)),
                })
              }
            />
            <SliderInput
              label="Overlap"
              value={p.overlap}
              min={0}
              max={Math.max(0, p.chunk_size - 1)}
              step={p.unit === "words" ? 1 : 10}
              suffix={p.unit}
              onChange={(overlap) => onUpdateParams("fixed", { overlap })}
            />
            <div className="space-y-2 pt-1 border-t border-[#252936]">
              <SwitchRow
                label="Respect Word Boundaries"
                checked={p.respect_word_boundaries}
                onChange={(respect_word_boundaries) =>
                  onUpdateParams("fixed", { respect_word_boundaries })
                }
              />
              <SwitchRow
                label="Trim Whitespace"
                checked={p.trim_whitespace}
                onChange={(trim_whitespace) =>
                  onUpdateParams("fixed", { trim_whitespace })
                }
              />
            </div>
          </div>
        );
      }

      case "sliding": {
        const p = params.sliding;
        const maxWin = p.unit === "chars" ? 2500 : 400;
        const minWin = p.unit === "chars" ? 60 : 15;
        const step = p.unit === "chars" ? 20 : 5;
        const overlapPct =
          p.window_size > 0
            ? Math.round(((p.window_size - p.stride) / p.window_size) * 100)
            : 0;
        return (
          <div className="space-y-4">
            <PillToggle
              label="Unit"
              value={p.unit}
              options={[
                { value: "chars", label: "chars" },
                { value: "words", label: "words" },
                { value: "tokens", label: "tokens" },
              ]}
              onChange={(unit) => {
                const nextWin = unit === "chars" ? 400 : unit === "words" ? 75 : 120;
                const nextStride = Math.max(1, Math.round(nextWin * 0.72));
                onUpdateParams("sliding", {
                  unit,
                  window_size: nextWin,
                  stride: nextStride,
                });
              }}
            />
            <SliderInput
              label="Window Size"
              value={p.window_size}
              min={minWin}
              max={maxWin}
              step={step}
              suffix={p.unit}
              onChange={(window_size) =>
                onUpdateParams("sliding", {
                  window_size,
                  stride: Math.min(p.stride, window_size),
                })
              }
            />
            <SliderInput
              label="Step Size (Stride)"
              value={p.stride}
              min={1}
              max={p.window_size}
              step={p.unit === "chars" ? 10 : 1}
              suffix={p.unit}
              hint={`Derived overlap: ${overlapPct}% (${Math.max(0, p.window_size - p.stride)} ${p.unit})`}
              onChange={(stride) => onUpdateParams("sliding", { stride })}
            />
            <div className="pt-1 border-t border-[#252936]">
              <SwitchRow
                label="Align to Word Boundaries"
                checked={p.align_word_boundaries}
                onChange={(align_word_boundaries) =>
                  onUpdateParams("sliding", { align_word_boundaries })
                }
              />
            </div>
          </div>
        );
      }

      case "token": {
        const p = params.token;
        return (
          <div className="space-y-4">
            <PillToggle
              label="Tokenizer (tiktoken)"
              value={p.tokenizer}
              options={[
                { value: "cl100k_base", label: "cl100k_base" },
                { value: "o200k_base", label: "o200k_base" },
              ]}
              onChange={(tokenizer) => onUpdateParams("token", { tokenizer })}
            />
            <SliderInput
              label="Chunk Size"
              value={p.chunk_size}
              min={20}
              max={1024}
              step={10}
              suffix="tok"
              onChange={(chunk_size) =>
                onUpdateParams("token", {
                  chunk_size,
                  overlap: Math.min(p.overlap, Math.max(0, chunk_size - 1)),
                })
              }
            />
            <SliderInput
              label="Token Overlap"
              value={p.overlap}
              min={0}
              max={Math.max(0, p.chunk_size - 1)}
              step={5}
              suffix="tok"
              onChange={(overlap) => onUpdateParams("token", { overlap })}
            />
            <div className="pt-1 border-t border-[#252936]">
              <SwitchRow
                label="Strip Newlines"
                checked={p.strip_newlines}
                onChange={(strip_newlines) =>
                  onUpdateParams("token", { strip_newlines })
                }
              />
            </div>
          </div>
        );
      }

      case "sentence": {
        const p = params.sentence;
        return (
          <div className="space-y-4">
            <SliderInput
              label="Sentences per Chunk"
              value={p.sentences_per_chunk}
              min={1}
              max={15}
              step={1}
              suffix="sent"
              onChange={(sentences_per_chunk) =>
                onUpdateParams("sentence", {
                  sentences_per_chunk,
                  sentence_overlap: Math.min(
                    p.sentence_overlap,
                    Math.max(0, sentences_per_chunk - 1)
                  ),
                })
              }
            />
            <SliderInput
              label="Sentence Overlap"
              value={p.sentence_overlap}
              min={0}
              max={Math.max(0, p.sentences_per_chunk - 1)}
              step={1}
              suffix="sent"
              onChange={(sentence_overlap) =>
                onUpdateParams("sentence", { sentence_overlap })
              }
            />
            <SliderInput
              label="Min Sentence Length"
              value={p.min_sentence_length}
              min={1}
              max={120}
              step={5}
              suffix="chr"
              onChange={(min_sentence_length) =>
                onUpdateParams("sentence", { min_sentence_length })
              }
            />
            <div className="space-y-3 pt-1 border-t border-[#252936]">
              <SwitchRow
                label="Max Chunk Size Cap"
                checked={p.use_max_chars}
                onChange={(use_max_chars) =>
                  onUpdateParams("sentence", { use_max_chars })
                }
              />
              {p.use_max_chars && (
                <SliderInput
                  label="Max Chunk Chars"
                  value={p.max_chars}
                  min={150}
                  max={3000}
                  step={50}
                  suffix="chr"
                  onChange={(max_chars) =>
                    onUpdateParams("sentence", { max_chars })
                  }
                />
              )}
              <SwitchRow
                label="Abbreviation-Safe Splitting"
                checked={p.abbrev_safe}
                onChange={(abbrev_safe) =>
                  onUpdateParams("sentence", { abbrev_safe })
                }
              />
            </div>
          </div>
        );
      }

      case "recursive": {
        const p = params.recursive;
        return (
          <div className="space-y-4">
            <SliderInput
              label="Chunk Size"
              value={p.chunk_size}
              min={80}
              max={3000}
              step={25}
              suffix="chr"
              onChange={(chunk_size) =>
                onUpdateParams("recursive", {
                  chunk_size,
                  chunk_overlap: Math.min(
                    p.chunk_overlap,
                    Math.max(0, chunk_size - 1)
                  ),
                })
              }
            />
            <SliderInput
              label="Chunk Overlap"
              value={p.chunk_overlap}
              min={0}
              max={Math.max(0, p.chunk_size - 1)}
              step={10}
              suffix="chr"
              onChange={(chunk_overlap) =>
                onUpdateParams("recursive", { chunk_overlap })
              }
            />
            <PillToggle
              label="Keep Separator"
              value={p.keep_separator}
              options={[
                { value: "none", label: "none" },
                { value: "start", label: "start" },
                { value: "end", label: "end" },
              ]}
              onChange={(keep_separator) =>
                onUpdateParams("recursive", { keep_separator })
              }
            />
            <div className="pt-1 border-t border-[#252936]">
              <SeparatorChips
                separators={p.separators}
                onChange={(separators) =>
                  onUpdateParams("recursive", { separators })
                }
              />
            </div>
          </div>
        );
      }

      case "document": {
        const p = params.document;
        return (
          <div className="space-y-4">
            <PillToggle
              label="Split Level"
              value={p.split_level}
              options={[
                { value: "pages", label: "pages" },
                { value: "markdown_headers", label: "headers" },
                { value: "paragraphs", label: "paras" },
              ]}
              onChange={(split_level) =>
                onUpdateParams("document", { split_level })
              }
            />
            <div className="space-y-3 pt-1 border-t border-[#252936]">
              <SwitchRow
                label="Max Section Size Fallback"
                checked={p.use_max_section_size}
                onChange={(use_max_section_size) =>
                  onUpdateParams("document", { use_max_section_size })
                }
              />
              {p.use_max_section_size && (
                <SliderInput
                  label="Max Section Size"
                  value={p.max_section_size}
                  min={200}
                  max={4000}
                  step={50}
                  suffix="chr"
                  onChange={(max_section_size) =>
                    onUpdateParams("document", { max_section_size })
                  }
                />
              )}
              <SwitchRow
                label="Prepend Heading / Page Label"
                checked={p.prepend_heading}
                onChange={(prepend_heading) =>
                  onUpdateParams("document", { prepend_heading })
                }
              />
              <SwitchRow
                label="Preserve Page Boundaries"
                checked={p.preserve_page_boundaries}
                onChange={(preserve_page_boundaries) =>
                  onUpdateParams("document", { preserve_page_boundaries })
                }
              />
            </div>
          </div>
        );
      }

      case "hierarchical": {
        const p = params.hierarchical;
        return (
          <div className="space-y-4">
            <SliderInput
              label="Parent Chunk Size"
              value={p.parent_chunk_size}
              min={300}
              max={4000}
              step={50}
              suffix="chr"
              onChange={(parent_chunk_size) =>
                onUpdateParams("hierarchical", {
                  parent_chunk_size,
                  parent_overlap: Math.min(
                    p.parent_overlap,
                    parent_chunk_size - 1
                  ),
                  child_chunk_size: Math.min(
                    p.child_chunk_size,
                    parent_chunk_size
                  ),
                })
              }
            />
            <SliderInput
              label="Parent Overlap"
              value={p.parent_overlap}
              min={0}
              max={Math.max(0, p.parent_chunk_size - 1)}
              step={20}
              suffix="chr"
              onChange={(parent_overlap) =>
                onUpdateParams("hierarchical", { parent_overlap })
              }
            />
            <SliderInput
              label="Child Chunk Size"
              value={p.child_chunk_size}
              min={60}
              max={p.parent_chunk_size}
              step={20}
              suffix="chr"
              onChange={(child_chunk_size) =>
                onUpdateParams("hierarchical", {
                  child_chunk_size,
                  child_overlap: Math.min(
                    p.child_overlap,
                    Math.max(0, child_chunk_size - 1)
                  ),
                })
              }
            />
            <SliderInput
              label="Child Overlap"
              value={p.child_overlap}
              min={0}
              max={Math.max(0, p.child_chunk_size - 1)}
              step={10}
              suffix="chr"
              onChange={(child_overlap) =>
                onUpdateParams("hierarchical", { child_overlap })
              }
            />
            <div className="pt-1 border-t border-[#252936]">
              <PillToggle
                label="Display Mode"
                value={p.display_mode}
                options={[
                  { value: "nested", label: "nested" },
                  { value: "children_only", label: "children only" },
                ]}
                onChange={(display_mode) =>
                  onUpdateParams("hierarchical", { display_mode })
                }
              />
            </div>
          </div>
        );
      }

      case "semantic": {
        const p = params.semantic;
        const sensConfig =
          p.breakpoint_mode === "percentile"
            ? {
                label: "Lowest Similarity Percentile",
                min: 5,
                max: 50,
                step: 1,
                suffix: "%",
                hint: "Splits at the lowest N% cosine similarity drops.",
              }
            : p.breakpoint_mode === "threshold"
            ? {
                label: "Cosine Similarity Threshold",
                min: 0.15,
                max: 0.85,
                step: 0.01,
                suffix: "cos",
                hint: "Splits whenever adjacent window similarity < threshold.",
              }
            : {
                label: "Std Dev Below Mean",
                min: 0.5,
                max: 3.0,
                step: 0.1,
                suffix: "σ",
                hint: "Splits when similarity drops below mean − k·σ.",
              };

        return (
          <div className="space-y-4">
            <PillToggle
              label="Breakpoint Mode"
              value={p.breakpoint_mode}
              options={[
                { value: "percentile", label: "percentile" },
                { value: "threshold", label: "threshold" },
                { value: "std_dev", label: "std_dev" },
              ]}
              onChange={(breakpoint_mode) => {
                const defaultSens =
                  breakpoint_mode === "percentile"
                    ? 25
                    : breakpoint_mode === "threshold"
                    ? 0.45
                    : 1.0;
                onUpdateParams("semantic", {
                  breakpoint_mode,
                  sensitivity: defaultSens,
                });
              }}
            />
            <SliderInput
              label={sensConfig.label}
              value={p.sensitivity}
              min={sensConfig.min}
              max={sensConfig.max}
              step={sensConfig.step}
              suffix={sensConfig.suffix}
              hint={sensConfig.hint}
              onChange={(sensitivity) =>
                onUpdateParams("semantic", { sensitivity })
              }
            />
            <SliderInput
              label="Buffer Window Size"
              value={p.buffer_size}
              min={1}
              max={3}
              step={1}
              suffix="sent"
              hint="Adjacent sentences combined around each index."
              onChange={(buffer_size) =>
                onUpdateParams("semantic", { buffer_size })
              }
            />
            <SliderInput
              label="Min Chunk Size"
              value={p.min_chunk_size}
              min={40}
              max={1000}
              step={20}
              suffix="chr"
              onChange={(min_chunk_size) =>
                onUpdateParams("semantic", {
                  min_chunk_size,
                  max_chunk_size: Math.max(p.max_chunk_size, min_chunk_size + 50),
                })
              }
            />
            <SliderInput
              label="Max Chunk Size"
              value={p.max_chunk_size}
              min={Math.max(150, p.min_chunk_size + 50)}
              max={4000}
              step={50}
              suffix="chr"
              onChange={(max_chunk_size) =>
                onUpdateParams("semantic", { max_chunk_size })
              }
            />
            <div className="pt-1 border-t border-[#252936]">
              <SwitchRow
                label="Show Boundary Similarity Scores"
                checked={p.show_boundary_similarity}
                onChange={(show_boundary_similarity) =>
                  onUpdateParams("semantic", { show_boundary_similarity })
                }
              />
            </div>
          </div>
        );
      }
    }
  };

  const showOverlapRatio =
    metrics?.overlap_ratio !== null &&
    metrics?.overlap_ratio !== undefined &&
    metrics.overlap_ratio > 0;

  return (
    <aside className="w-[330px] shrink-0 border-r border-[#252936] bg-[#161922] flex flex-col h-full overflow-hidden">
      {/* Scrollable controls area */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {/* Strategy Selector */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="strategy-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#8E96AB]"
            >
              Strategy
            </label>
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 text-[11px] text-[#9CA3B8] hover:text-[#F8FAFC] transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset defaults</span>
            </button>
          </div>

          <div className="relative">
            <select
              id="strategy-select"
              value={strategy}
              onChange={(e) => onStrategyChange(e.target.value as StrategyName)}
              className="w-full appearance-none rounded-lg border border-[#2C3142] bg-[#111318] pl-3.5 pr-9 py-2.5 text-[13px] font-medium text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none cursor-pointer"
            >
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#161922]">
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E96AB]" />
          </div>

          <p className="text-[12px] leading-relaxed text-[#9CA3B8]">
            {activeMeta.description}
          </p>
        </div>

        <div className="border-t border-[#252936]" />

        {/* Dynamic Strategy Settings */}
        <div>{renderSettings()}</div>
      </div>

      {/* Pinned Metrics Footer */}
      <div className="shrink-0 border-t border-[#252936] bg-[#13161E] px-5 py-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8E96AB]">
            Chunk Summary
          </span>
          {loading && (
            <span className="text-[11px] font-mono text-[#818CF8]">
              computing...
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <MetricRow
            label="Total Chunks"
            value={metrics ? String(metrics.total_chunks) : "—"}
          />
          <MetricRow
            label="Total Tokens"
            value={metrics ? metrics.total_tokens.toLocaleString() : "—"}
          />
          <MetricRow
            label="Avg Size"
            value={metrics ? `${metrics.avg_chunk_size} tok` : "—"}
          />
          <MetricRow
            label="Min / Max"
            value={
              metrics ? `${metrics.min_tokens} / ${metrics.max_tokens}` : "—"
            }
          />
          {showOverlapRatio && (
            <MetricRow
              label="Overlap Ratio"
              value={`${(metrics!.overlap_ratio! * 100).toFixed(1)}%`}
            />
          )}
          <MetricRow
            label="Latency"
            value={computeMs !== null ? `${computeMs} ms` : "—"}
          />
        </div>
      </div>
    </aside>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-lg border border-[#242836] bg-[#181B25] px-3 py-2">
      <span className="text-[11px] text-[#8E96AB]">{label}</span>
      <span className="mt-0.5 font-mono text-[13px] font-medium text-[#F1F3F7] tabular-nums">
        {value}
      </span>
    </div>
  );
}
