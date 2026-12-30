import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn, moveArrayItem } from "@/lib/utils";

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-(--key-line) bg-(--sheet) p-5 sm:p-7", className)}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-medium tracking-tight text-white">
            {title}
          </h2>
          {description && (
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-slate-400">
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
          className="block text-sm font-medium text-slate-300"
        >
          {label}
        </label>
        {hint && (
          <span className="text-right text-xs text-slate-400">{hint}</span>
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
        "h-10 rounded-lg border-(--key-line) bg-(--well) px-3 text-slate-100 placeholder:text-slate-400 focus-visible:border-(--mark) focus-visible:ring-0 dark:bg-(--well)",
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
        "min-h-20 rounded-lg border-(--key-line) bg-(--well) px-3 py-2 leading-relaxed text-slate-100 placeholder:text-slate-400 focus-visible:border-(--mark) focus-visible:ring-0 dark:bg-(--well)",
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
        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/8 hover:text-white disabled:pointer-events-none disabled:opacity-30"
      >
        <ArrowUp size={13} />
      </button>
      <button
        type="button"
        onClick={onMoveDown}
        disabled={index >= total - 1}
        title={`Move ${labelPrefix} down`}
        aria-label={`Move ${labelPrefix} down`}
        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/8 hover:text-white disabled:pointer-events-none disabled:opacity-30"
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
        <p className="text-sm text-slate-400">{emptyText}</p>
      ) : variant === "chips" ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-(--key-line) bg-(--sheet-raised) py-1 pl-3 pr-1 text-sm text-slate-200"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${item}`}
                className="flex h-6 w-6 items-center justify-center rounded text-slate-400 transition-colors hover:bg-white/10 hover:text-red-400"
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
              <span className="w-5 shrink-0 text-right font-mono text-xs text-slate-400">
                {idx + 1}
              </span>
              <ConsoleInput
                value={item}
                onChange={(e) => updateAt(idx, e.target.value)}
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
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors shrink-0 hover:bg-red-500/10 hover:text-red-400"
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
        />
        <button
          type="button"
          onClick={addItem}
          disabled={!draft.trim()}
          className="key h-10 shrink-0 px-3 text-sm font-medium disabled:pointer-events-none disabled:opacity-40"
        >
          <Plus size={13} />
          Add
        </button>
      </div>
    </div>
  );
}
