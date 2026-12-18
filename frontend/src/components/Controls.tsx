import { useState } from "react";
import { ArrowUp, ArrowDown, X, Plus } from "lucide-react";

interface SliderInputProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  hint?: string;
  onChange: (val: number) => void;
}

export function SliderInput({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  hint,
  onChange,
}: SliderInputProps) {
  const safeMax = Math.max(min, max);
  const clamped = Math.min(safeMax, Math.max(min, value));

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseFloat(e.target.value);
    if (!Number.isNaN(parsed)) {
      onChange(Math.min(safeMax, Math.max(min, parsed)));
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[12px] text-[#8B8D98]">{label}</label>
        <div className="flex items-center gap-1">
          <input
            type="number"
            value={clamped}
            min={min}
            max={safeMax}
            step={step}
            onChange={handleNumberChange}
            className="w-[68px] rounded border border-[#1F2028] bg-[#09090B] px-1.5 py-0.5 text-right font-mono text-[11px] text-[#F4F4F5] focus:border-[#6366F1] focus:outline-none"
          />
          {suffix && (
            <span className="font-mono text-[10px] text-[#5E606E] min-w-[26px]">
              {suffix}
            </span>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={safeMax}
        step={step}
        value={clamped}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
      />
      {hint && (
        <p className="font-mono text-[10px] text-[#5E606E] leading-tight">
          {hint}
        </p>
      )}
    </div>
  );
}

interface PillOption<T extends string> {
  value: T;
  label: string;
}

interface PillToggleProps<T extends string> {
  label: string;
  value: T;
  options: PillOption<T>[];
  onChange: (val: T) => void;
}

export function PillToggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: PillToggleProps<T>) {
  return (
    <div className="space-y-1.5">
      <div className="text-[12px] text-[#8B8D98]">{label}</div>
      <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-md border border-[#1F2028] bg-[#09090B] p-0.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rounded px-2 py-1 text-[11px] font-mono transition-colors ${
                active
                  ? "bg-[#6366F1]/15 text-[#F4F4F5] border border-[#6366F1]/50"
                  : "text-[#8B8D98] hover:text-[#F4F4F5] border border-transparent"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface SwitchRowProps {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

export function SwitchRow({ label, checked, onChange }: SwitchRowProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-2 py-0.5 text-left group"
    >
      <span className="text-[12px] text-[#8B8D98] group-hover:text-[#F4F4F5] transition-colors">
        {label}
      </span>
      <span
        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? "bg-[#6366F1]/25 border-[#6366F1]"
            : "bg-[#09090B] border-[#1F2028]"
        }`}
      >
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full transition-transform ${
            checked ? "translate-x-3.5 bg-[#6366F1]" : "translate-x-0.5 bg-[#5E606E]"
          }`}
        />
      </span>
    </button>
  );
}

interface SeparatorChipsProps {
  separators: string[];
  onChange: (next: string[]) => void;
}

function formatSepDisplay(sep: string): string {
  if (sep === "") return '"" (char)';
  if (sep === " ") return '" " (space)';
  return sep;
}

export function SeparatorChips({ separators, onChange }: SeparatorChipsProps) {
  const [draft, setDraft] = useState("");

  const addSeparator = () => {
    const val = draft;
    if (separators.includes(val)) {
      setDraft("");
      return;
    }
    onChange([...separators, val]);
    setDraft("");
  };

  const removeAt = (idx: number) => {
    const next = separators.filter((_, i) => i !== idx);
    onChange(next.length > 0 ? next : [""]);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= separators.length) return;
    const next = [...separators];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="text-[12px] text-[#8B8D98]">Separator Hierarchy</div>
      <div className="space-y-1">
        {separators.map((sep, idx) => (
          <div
            key={`${sep}-${idx}`}
            className="flex items-center justify-between gap-1.5 rounded border border-[#1F2028] bg-[#09090B] px-2 py-1"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-[10px] text-[#5E606E]">
                {idx + 1}.
              </span>
              <code className="font-mono text-[11px] text-[#F4F4F5] truncate">
                {formatSepDisplay(sep)}
              </code>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                className="p-0.5 text-[#5E606E] hover:text-[#F4F4F5] disabled:opacity-30"
                title="Move up"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={idx === separators.length - 1}
                onClick={() => move(idx, 1)}
                className="p-0.5 text-[#5E606E] hover:text-[#F4F4F5] disabled:opacity-30"
                title="Move down"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                className="p-0.5 text-[#5E606E] hover:text-rose-400"
                title="Remove"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addSeparator();
            }
          }}
          placeholder="Add e.g. \n, ; , ---"
          className="flex-1 rounded border border-[#1F2028] bg-[#09090B] px-2 py-1 font-mono text-[11px] text-[#F4F4F5] placeholder:text-[#5E606E] focus:border-[#6366F1] focus:outline-none"
        />
        <button
          type="button"
          onClick={addSeparator}
          className="inline-flex items-center gap-1 rounded border border-[#1F2028] bg-[#161820] hover:border-[#6366F1]/70 px-2 py-1 text-[11px] text-[#F4F4F5]"
          title="Add separator"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
