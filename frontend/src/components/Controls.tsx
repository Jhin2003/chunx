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
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[13px] text-[#C4CAD8]">{label}</label>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            value={clamped}
            min={min}
            max={safeMax}
            step={step}
            onChange={handleNumberChange}
            className="w-[72px] rounded-md border border-[#2C3142] bg-[#111318] px-2 py-1 text-right font-mono text-[12px] text-[#F1F3F7] focus:border-[#818CF8] focus:outline-none"
          />
          {suffix && (
            <span className="font-mono text-[11px] text-[#8E96AB] min-w-[28px]">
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
        <p className="text-[11px] text-[#8E96AB] leading-snug">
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
    <div className="space-y-2">
      <div className="text-[13px] text-[#C4CAD8]">{label}</div>
      <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-lg border border-[#282D3B] bg-[#111318] p-1">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rounded-md px-2 py-1.5 text-[12px] font-mono transition-colors ${
                active
                  ? "bg-[#818CF8]/20 text-[#F8FAFC] border border-[#818CF8]/50 font-medium"
                  : "text-[#9CA3B8] hover:text-[#F1F3F7] border border-transparent"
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
      className="w-full flex items-center justify-between gap-3 py-1 text-left group"
    >
      <span className="text-[13px] text-[#C4CAD8] group-hover:text-[#F8FAFC] transition-colors">
        {label}
      </span>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? "bg-[#818CF8]/30 border-[#818CF8]"
            : "bg-[#111318] border-[#2E3445]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
            checked ? "translate-x-4 bg-[#818CF8]" : "translate-x-0.5 bg-[#7E869B]"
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
      <div className="text-[13px] text-[#C4CAD8]">Separator Hierarchy</div>
      <div className="space-y-1.5">
        {separators.map((sep, idx) => (
          <div
            key={`${sep}-${idx}`}
            className="flex items-center justify-between gap-1.5 rounded-md border border-[#282D3B] bg-[#111318] px-2.5 py-1.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-[11px] text-[#8E96AB]">
                {idx + 1}.
              </span>
              <code className="font-mono text-[12px] text-[#F1F3F7] truncate">
                {formatSepDisplay(sep)}
              </code>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                className="p-0.5 text-[#8E96AB] hover:text-[#F8FAFC] disabled:opacity-30"
                title="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === separators.length - 1}
                onClick={() => move(idx, 1)}
                className="p-0.5 text-[#8E96AB] hover:text-[#F8FAFC] disabled:opacity-30"
                title="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                className="p-0.5 text-[#8E96AB] hover:text-rose-400"
                title="Remove"
              >
                <X className="h-3.5 w-3.5" />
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
          className="flex-1 rounded-md border border-[#282D3B] bg-[#111318] px-2.5 py-1.5 font-mono text-[12px] text-[#F1F3F7] placeholder:text-[#6E768A] focus:border-[#818CF8] focus:outline-none"
        />
        <button
          type="button"
          onClick={addSeparator}
          className="inline-flex items-center gap-1 rounded-md border border-[#32384A] bg-[#1E2230] hover:border-[#818CF8]/70 px-2.5 py-1.5 text-[12px] text-[#F1F3F7]"
          title="Add separator"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
