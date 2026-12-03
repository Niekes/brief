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
    <TabsList aria-label={label}>
      {options.map((o) => (
        <TabsTrigger key={o.value} value={o.value}>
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
