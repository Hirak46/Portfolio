"use client";

/**
 * Form fields for the admin panel, including editors for lists of text and
 * lists of entries. Sections describe their fields with `FieldDef`s and
 * `FieldsEditor` draws them.
 */
import { useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  GripVertical,
  ListPlus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button, cx } from "./ui";

const INPUT =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500";

export function Label({ children, help }: { children: ReactNode; help?: ReactNode }) {
  return (
    <span className="mb-1.5 block">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{children}</span>
      {help && <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{help}</span>}
    </span>
  );
}

export function TextInput({
  value,
  onChange,
  type = "text",
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <input
      type={type}
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={cx(INPUT, className)}
    />
  );
}

export function TextArea({
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <textarea
      value={value ?? ""}
      rows={rows}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={cx(INPUT, "resize-y leading-relaxed")}
    />
  );
}

export function NumberInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      inputMode="numeric"
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
      className={INPUT}
    />
  );
}

export function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={INPUT}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative h-6 w-11 rounded-full transition-colors",
          checked ? "bg-teal-600" : "bg-slate-300 dark:bg-slate-700",
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5" : "translate-x-0.5",
          )}
        />
      </button>
      <span className="text-sm text-slate-700 dark:text-slate-200">{label}</span>
    </label>
  );
}

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** A list of short texts, shown as removable chips, with bulk paste. */
export function StringList({
  value,
  onChange,
  placeholder = "Add an item and press Enter",
  long,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  /** Show one row per item (for longer texts like certifications). */
  long?: boolean;
}) {
  const items = Array.isArray(value) ? value : [];
  const [draft, setDraft] = useState("");
  const [bulk, setBulk] = useState<string | null>(null);

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    onChange([...items, text]);
    setDraft("");
  };

  if (bulk !== null) {
    return (
      <div className="space-y-2">
        <TextArea value={bulk} onChange={setBulk} rows={Math.min(14, Math.max(4, items.length + 2))} />
        <p className="text-xs text-slate-500">One item per line.</p>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              onChange(bulk.split("\n").map((s) => s.trim()).filter(Boolean));
              setBulk(null);
            }}
          >
            Use this list
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setBulk(null)}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {long ? (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="group flex items-start gap-2">
              <div className="flex flex-col pt-1 opacity-60 group-hover:opacity-100">
                <button
                  className="rounded p-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  onClick={() => onChange(move(items, i, i - 1))}
                  aria-label="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  className="rounded p-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  onClick={() => onChange(move(items, i, i + 1))}
                  aria-label="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
              <TextArea
                value={item}
                rows={item.length > 90 ? 2 : 1}
                onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))}
              />
              <button
                className="mt-1.5 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                aria-label="Remove"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        items.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {items.map((item, i) => (
              <span
                key={`${item}-${i}`}
                className="group inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <button
                  className="hidden rounded-full p-0.5 hover:bg-slate-200 group-hover:inline dark:hover:bg-slate-700"
                  onClick={() => onChange(move(items, i, i - 1))}
                  aria-label="Move left"
                  title="Move earlier"
                >
                  <GripVertical className="h-3 w-3 rotate-90" />
                </button>
                {item}
                <button
                  className="rounded-full p-0.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20"
                  onClick={() => onChange(items.filter((_, j) => j !== i))}
                  aria-label={`Remove ${item}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )
      )}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className={INPUT}
        />
        <Button onClick={add} icon={<Plus className="h-4 w-4" />} disabled={!draft.trim()}>
          Add
        </Button>
        <Button
          variant="ghost"
          onClick={() => setBulk(items.join("\n"))}
          icon={<ListPlus className="h-4 w-4" />}
          title="Edit the whole list as text"
        >
          <span className="hidden sm:inline">Edit as text</span>
        </Button>
      </div>
    </div>
  );
}

/* ---------------------------- schema fields ---------------------------- */

export type FieldDef =
  | {
      key: string;
      label: string;
      type: "text" | "url" | "email" | "textarea";
      placeholder?: string;
      help?: string;
      rows?: number;
      wide?: boolean;
    }
  | { key: string; label: string; type: "number"; help?: string; wide?: boolean }
  | { key: string; label: string; type: "toggle"; help?: string; wide?: boolean }
  | {
      key: string;
      label: string;
      type: "select";
      options: Array<{ value: string; label: string }>;
      help?: string;
      wide?: boolean;
    }
  | { key: string; label: string; type: "list"; placeholder?: string; long?: boolean; help?: string; wide?: boolean }
  | {
      key: string;
      label: string;
      type: "entries";
      fields: FieldDef[];
      itemTitle: (item: Record<string, unknown>) => string;
      newItem: () => Record<string, unknown>;
      help?: string;
      wide?: boolean;
    };

type Obj = Record<string, unknown>;

export function FieldsEditor({
  fields,
  value,
  onChange,
}: {
  fields: FieldDef[];
  value: Obj;
  onChange: (v: Obj) => void;
}) {
  const set = (key: string, v: unknown) => onChange({ ...value, [key]: v });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const wide =
          f.wide ?? (f.type === "textarea" || f.type === "list" || f.type === "entries");
        const v = value?.[f.key];
        let control: ReactNode;
        switch (f.type) {
          case "text":
          case "url":
          case "email":
            control = (
              <TextInput
                type={f.type === "text" ? "text" : f.type}
                value={(v as string) ?? ""}
                onChange={(x) => set(f.key, x)}
                placeholder={f.placeholder}
              />
            );
            break;
          case "textarea":
            control = (
              <TextArea
                value={(v as string) ?? ""}
                onChange={(x) => set(f.key, x)}
                rows={f.rows ?? 4}
                placeholder={f.placeholder}
              />
            );
            break;
          case "number":
            control = <NumberInput value={Number(v ?? 0)} onChange={(x) => set(f.key, x)} />;
            break;
          case "toggle":
            control = <Toggle checked={!!v} onChange={(x) => set(f.key, x)} label={f.label} />;
            break;
          case "select":
            control = (
              <Select value={(v as string) ?? ""} onChange={(x) => set(f.key, x)} options={f.options} />
            );
            break;
          case "list":
            control = (
              <StringList
                value={(v as string[]) ?? []}
                onChange={(x) => set(f.key, x)}
                placeholder={f.placeholder}
                long={f.long}
              />
            );
            break;
          case "entries":
            control = (
              <EntryList
                items={(v as Obj[]) ?? []}
                onChange={(x) => set(f.key, x)}
                fields={f.fields}
                itemTitle={f.itemTitle}
                newItem={f.newItem}
                compact
              />
            );
            break;
        }
        return (
          <div key={f.key} className={wide ? "sm:col-span-2" : undefined}>
            {f.type === "toggle" ? (
              <div className="pt-6">{control}</div>
            ) : f.type === "list" || f.type === "entries" ? (
              <div>
                <Label help={f.help}>{f.label}</Label>
                {control}
              </div>
            ) : (
              <label className="block">
                <Label help={f.help}>{f.label}</Label>
                {control}
              </label>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A list of entries (education, awards…), each a collapsible card. */
export function EntryList({
  items,
  onChange,
  fields,
  itemTitle,
  itemSubtitle,
  newItem,
  addLabel = "Add entry",
  compact,
  extraActions,
}: {
  items: Obj[];
  onChange: (v: Obj[]) => void;
  fields: FieldDef[];
  itemTitle: (item: Obj) => string;
  itemSubtitle?: (item: Obj) => string;
  newItem: () => Obj;
  addLabel?: string;
  compact?: boolean;
  extraActions?: (item: Obj, index: number) => ReactNode;
}) {
  const list = Array.isArray(items) ? items : [];
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="space-y-2">
      {list.map((item, i) => {
        const isOpen = open === i;
        return (
          <div
            key={i}
            className={cx(
              "overflow-hidden rounded-xl border transition-colors",
              isOpen
                ? "border-teal-300 bg-teal-50/30 dark:border-teal-500/40 dark:bg-teal-500/5"
                : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-slate-700",
            )}
          >
            <div className="flex items-center gap-2 px-3 py-2.5">
              <button
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <ChevronDown
                  className={cx(
                    "h-4 w-4 shrink-0 text-slate-400 transition-transform",
                    isOpen && "rotate-180",
                  )}
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                    {itemTitle(item) || <em className="text-slate-400">Untitled</em>}
                  </span>
                  {itemSubtitle && itemSubtitle(item) && (
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                      {itemSubtitle(item)}
                    </span>
                  )}
                </span>
              </button>
              {extraActions?.(item, i)}
              <div className="flex shrink-0 items-center gap-0.5 text-slate-400">
                <IconButton label="Move up" onClick={() => onChange(move(list, i, i - 1))} disabled={i === 0}>
                  <ArrowUp className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label="Move down"
                  onClick={() => onChange(move(list, i, i + 1))}
                  disabled={i === list.length - 1}
                >
                  <ArrowDown className="h-4 w-4" />
                </IconButton>
                {!compact && (
                  <IconButton
                    label="Duplicate"
                    onClick={() => {
                      const next = [...list];
                      next.splice(i + 1, 0, JSON.parse(JSON.stringify(item)));
                      onChange(next);
                      setOpen(i + 1);
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </IconButton>
                )}
                <IconButton
                  label="Delete"
                  danger
                  onClick={() => {
                    onChange(list.filter((_, j) => j !== i));
                    setOpen(null);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
            {isOpen && (
              <div className="border-t border-slate-200 px-4 py-4 dark:border-slate-800">
                <FieldsEditor
                  fields={fields}
                  value={item}
                  onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))}
                />
              </div>
            )}
          </div>
        );
      })}
      <Button
        variant="subtle"
        size={compact ? "sm" : "md"}
        icon={<Plus className="h-4 w-4" />}
        onClick={() => {
          onChange([...list, newItem()]);
          setOpen(list.length);
        }}
      >
        {addLabel}
      </Button>
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  disabled,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "rounded-lg p-1.5 transition-colors disabled:opacity-30",
        danger
          ? "hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
          : "hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200",
      )}
    >
      {children}
    </button>
  );
}
