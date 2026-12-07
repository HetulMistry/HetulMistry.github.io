import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn, moveArrayItem } from "@/lib/utils";

export function SectionCard({
  kicker,
  title,
  description,
  actions,
  children,
  className,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("surface-card rounded-xl p-5 sm:p-6", className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
        <div className="min-w-0">
          {kicker && (
            <span className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              // {kicker}
            </span>
          )}
          <h2 className="font-display text-lg font-semibold text-white">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function FieldRow({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="block font-mono text-xs font-medium text-slate-300"
        >
          {label}
        </label>
        {hint && (
          <span className="font-mono text-[10px] text-slate-500">{hint}</span>
        )}
      </div>
      {children}
    </div>
  );
}

export function ConsoleInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <Input
      className={cn(
        "h-9 rounded-md border-white/10 bg-[#07090f]/90 px-3 text-sm text-slate-100 placeholder:text-slate-600 focus-visible:border-sky-400/60 focus-visible:ring-sky-400/20",
        className,
      )}
      {...props}
    />
  );
}

export function ConsoleTextarea({
  className,
  ...props
}: React.ComponentProps<typeof Textarea>) {
  return (
    <Textarea
      className={cn(
        "min-h-20 rounded-md border-white/10 bg-[#07090f]/90 px-3 py-2 text-sm leading-relaxed text-slate-100 placeholder:text-slate-600 focus-visible:border-sky-400/60 focus-visible:ring-sky-400/20",
        className,
      )}
      {...props}
    />
  );
}

export function ReorderButtons({
  index,
  total,
  onMoveUp,
  onMoveDown,
  labelPrefix = "item",
}: {
  index: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  labelPrefix?: string;
}) {
  return (
    <div className="inline-flex items-center gap-0.5">
      <button
        type="button"
        onClick={onMoveUp}
        disabled={index === 0}
        title={`Move ${labelPrefix} up`}
        aria-label={`Move ${labelPrefix} up`}
        className="rounded p-1 text-slate-400 transition hover:bg-white/8 hover:text-white disabled:pointer-events-none disabled:opacity-30"
      >
        <ArrowUp size={13} />
      </button>
      <button
        type="button"
        onClick={onMoveDown}
        disabled={index >= total - 1}
        title={`Move ${labelPrefix} down`}
        aria-label={`Move ${labelPrefix} down`}
        className="rounded p-1 text-slate-400 transition hover:bg-white/8 hover:text-white disabled:pointer-events-none disabled:opacity-30"
      >
        <ArrowDown size={13} />
      </button>
    </div>
  );
}

/**
 * Edits an ordered list of strings either as compact chips or full-width editable rows.
 */
export function StringListEditor({
  items,
  onChange,
  placeholder = "Add item and press Enter...",
  variant = "chips",
  emptyText = "No items yet.",
}: {
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  variant?: "chips" | "rows";
  emptyText?: string;
}) {
  const [draft, setDraft] = useState("");

  const addItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (variant === "chips" && items.includes(trimmed)) {
      setDraft("");
      return;
    }
    onChange([...items, trimmed]);
    setDraft("");
  };

  const removeAt = (index: number) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  const moveItem = (from: number, to: number) => {
    onChange(moveArrayItem(items, from, to));
  };

  const updateAt = (index: number, value: string) => {
    const copy = [...items];
    copy[index] = value;
    onChange(copy);
  };

  return (
    <div className="space-y-2.5">
      {items.length === 0 ? (
        <p className="font-mono text-xs text-slate-500">{emptyText}</p>
      ) : variant === "chips" ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2.5 py-1 font-mono text-xs text-slate-200"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${item}`}
                className="rounded p-0.5 text-slate-400 transition hover:bg-white/10 hover:text-red-300"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span className="w-5 shrink-0 text-right font-mono text-[11px] text-slate-600">
                {idx + 1}
              </span>
              <ConsoleInput
                value={item}
                onChange={(e) => updateAt(idx, e.target.value)}
                className="font-mono text-xs"
              />
              <ReorderButtons
                index={idx}
                total={items.length}
                onMoveUp={() => moveItem(idx, idx - 1)}
                onMoveDown={() => moveItem(idx, idx + 1)}
              />
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove row ${idx + 1}`}
                className="rounded p-1.5 text-slate-500 transition hover:bg-red-500/10 hover:text-red-300"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <ConsoleInput
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className="font-mono text-xs"
        />
        <button
          type="button"
          onClick={addItem}
          disabled={!draft.trim()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3 font-mono text-xs font-medium text-slate-200 transition hover:border-sky-400/40 hover:bg-sky-400/10 hover:text-white disabled:pointer-events-none disabled:opacity-40"
        >
          <Plus size={13} />
          Add
        </button>
      </div>
    </div>
  );
}
