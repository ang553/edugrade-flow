import { RotateCcw } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { Button } from "./Button";

export type FilterBarProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  searchSlot?: ReactNode;
  onClear?: () => void;
  clearLabel?: string;
  hasActiveFilters?: boolean;
};

export function FilterBar({
  children,
  searchSlot,
  onClear,
  clearLabel = "Limpiar filtros",
  hasActiveFilters = false,
  className = "",
  ...props
}: FilterBarProps) {
  return (
    <div
      className={`rounded-lg border border-border bg-background/55 p-2.5 ${className}`.trim()}
      {...props}
    >
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(210px,1.45fr)] lg:items-end">
        {children}
        {searchSlot ? (
          <div className="sm:col-span-2 lg:col-span-1">{searchSlot}</div>
        ) : null}
      </div>

      {hasActiveFilters && onClear ? (
        <div className="mt-2 flex justify-end border-t border-border/80 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
            className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          >
            {clearLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
