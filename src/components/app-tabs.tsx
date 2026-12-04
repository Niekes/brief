import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface AppTabsProps {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
}

/** Holds a tab list and its panels, which may sit far apart on the page; it draws no box of its own. */
export function AppTabs({ value, onValueChange, children }: AppTabsProps) {
  return (
    // Manual: only a click, Enter or Space opens a tab. Automatic would also open it on focus,
    // which a click causes too, so a slow tab would be asked for twice.
    <Tabs value={value} onValueChange={onValueChange} activationMode="manual" className="contents">
      {children}
    </Tabs>
  );
}

export interface AppTabListProps {
  /** The accessible name of the list. */
  label: string;
  options: { value: string; label: string }[];
}

export function AppTabList({ label, options }: AppTabListProps) {
  return (
    // As tall and as round as a menu's trigger, so the list fits in the menubar's box.
    <TabsList
      aria-label={label}
      className="rounded-sm group-data-[orientation=horizontal]/tabs:h-7"
    >
      {options.map((o) => (
        // Rounded to sit concentric in the list's 3px padding. The halo alone shows focus,
        // without the primitive's ring-coloured border and outline. An idle tab takes the list's
        // muted text, which hover keeps.
        <TabsTrigger
          key={o.value}
          value={o.value}
          className="rounded-[calc(var(--radius)*0.6_-_3px)] text-inherit focus-visible:border-transparent focus-visible:outline-0 dark:text-inherit"
        >
          {o.label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

/** Lays its content out in a centred column, no wider than where the panel sits. */
export function AppTabPanel({ value, children }: { value: string; children: ReactNode }) {
  return (
    // Not a focus stop of its own: the content has its own controls, and the panel shows no focus.
    <TabsContent value={value} tabIndex={-1} className="flex w-full flex-col items-center">
      {children}
    </TabsContent>
  );
}
