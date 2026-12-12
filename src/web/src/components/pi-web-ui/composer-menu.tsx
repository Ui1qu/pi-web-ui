import { cn } from "@/lib/utils";

export type ComposerMenuItem = {
  key: string;
  label: string;
  hint?: string;
  description?: string;
  badge?: string;
};

/**
 * Popover listing slash commands or workspace files above the composer.
 *
 * Rendered inside the PromptInput form, so every interactive element is
 * `type="button"` and selection happens on mouse down (before focus moves).
 */
export function ComposerMenu({
  activeIndex,
  emptyText,
  items,
  onHover,
  onSelect,
  title,
}: {
  activeIndex: number;
  emptyText: string;
  items: ComposerMenuItem[];
  onHover: (index: number) => void;
  onSelect: (index: number) => void;
  title?: string;
}) {
  return (
    <div
      className="absolute right-0 bottom-full left-0 z-30 mb-2 max-h-72 overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg"
      role="listbox"
    >
      {title && (
        <div className="px-2 py-1 font-medium text-[11px] text-muted-foreground uppercase tracking-wide">{title}</div>
      )}
      {items.map((item, index) => (
        <button
          aria-selected={index === activeIndex}
          className={cn(
            "flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left",
            index === activeIndex && "bg-muted",
          )}
          key={item.key}
          onMouseDown={(event) => {
            event.preventDefault();
            onSelect(index);
          }}
          onMouseEnter={() => onHover(index)}
          role="option"
          type="button"
        >
          <span className="shrink-0 font-mono text-sm">{item.label}</span>
          {item.hint && <span className="shrink-0 text-muted-foreground text-xs">{item.hint}</span>}
          {item.description && (
            <span className="ml-auto min-w-0 truncate text-muted-foreground text-xs">{item.description}</span>
          )}
          {item.badge && (
            <span className="shrink-0 rounded border px-1 text-[10px] text-muted-foreground uppercase">
              {item.badge}
            </span>
          )}
        </button>
      ))}
      {items.length === 0 && (
        <div className="px-2 py-3 text-center text-muted-foreground text-sm">{emptyText}</div>
      )}
    </div>
  );
}
