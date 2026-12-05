import type { ReactNode } from "react";
import { cn } from "cn";

export interface AppFloatingButtonProps {
  /** The accessible name and tooltip. */
  label: string;
  /** Widens the round button into a pill. */
  expanded: boolean;
  /** Widens and heightens the pill further, for a line of text above its content. */
  wide?: boolean;
  /** Busy with something that cannot be stopped: clicks do nothing, and it is not greyed out. */
  waiting?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** A round button floating at the bottom centre of the screen that can widen into a pill. */
export function AppFloatingButton({
  label,
  expanded,
  wide = false,
  waiting = false,
  onClick,
  children,
}: AppFloatingButtonProps) {
  return (
    <button
      type="button"
      data-slot="floating-button"
      data-expanded={expanded}
      aria-label={label}
      title={label}
      aria-disabled={waiting}
      aria-busy={waiting}
      onClick={() => !waiting && onClick()}
      // A click leaves focus where it is, so the cursor stays in the Field the writer is in.
      onMouseDown={(e) => e.preventDefault()}
      // The pill takes the popover's colours, so the theme's colours show on it; hover tones are in
      // src/index.css with every other control's.
      className={cn(
        "fixed bottom-6 left-1/2 z-20 flex min-h-12 -translate-x-1/2 items-center justify-center gap-2 overflow-hidden rounded-full border shadow-lg outline-none transition-[width,background-color] duration-300 focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none aria-disabled:cursor-progress [&_svg]:size-5 [&_svg]:shrink-0",
        !expanded && "w-12 bg-primary text-primary-foreground",
        expanded && "bg-popover px-4 text-popover-foreground",
        expanded && (wide ? "w-[min(24rem,calc(100vw-2rem))] flex-col gap-1 py-2" : "w-72"),
      )}
    >
      {children}
    </button>
  );
}
