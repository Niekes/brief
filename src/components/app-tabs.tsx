import { useId, useState, type ReactNode } from "react";
import { MotionConfig, motion } from "motion/react";
import { PlusIcon, XIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppButton } from "@/components/app-button";

// How the tabs' indicators and hover pill slide; still for whoever asks the system for less motion.
const SLIDE = { type: "spring", stiffness: 400, damping: 30 } as const;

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
  /** The tab that is open, which the sliding pill marks. */
  value: string;
  options: { value: string; label: string }[];
}

export function AppTabList({ label, value, options }: AppTabListProps) {
  const pill = useId();
  return (
    <MotionConfig reducedMotion="user">
      {/* As tall and as round as a menu's trigger, so the list fits in the menubar's box. */}
      <TabsList
        aria-label={label}
        className="rounded-sm border bg-muted/40 group-data-[orientation=horizontal]/tabs:h-7"
      >
        {options.map((o) => (
          // Rounded to sit concentric in the list's 3px padding. The halo alone shows focus,
          // without the primitive's ring-coloured border and outline. An idle tab takes the list's
          // muted text, which hover keeps. The open tab's own fill gives way to the sliding pill.
          <TabsTrigger
            key={o.value}
            value={o.value}
            className="z-0 rounded-[calc(var(--radius)*0.6_-_3px)] text-inherit focus-visible:border-transparent focus-visible:outline-0 data-[state=active]:bg-transparent data-[state=active]:shadow-none dark:text-inherit dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-transparent"
          >
            {o.value === value && (
              <motion.span
                layoutId={pill}
                transition={SLIDE}
                className="absolute inset-0 -z-10 rounded-[inherit] bg-background shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_10px_-4px_rgba(0,0,0,0.15)] ring-1 ring-border"
              />
            )}
            {o.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </MotionConfig>
  );
}

export interface AppDraftTabsProps {
  /** The accessible name of the list. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  tabs: { value: string; label: string; closeLabel: string }[];
  onClose: (value: string) => void;
  addLabel: string;
  onAdd: () => void;
  /** A short note at the end of the row, in muted text; null shows none. */
  status: string | null;
}

interface ClosableTabProps {
  tab: AppDraftTabsProps["tabs"][number];
  open: boolean;
  hovered: boolean;
  /** Names the list's sliding marks, so they slide only within it. */
  slideId: string;
  onHover: () => void;
  onClose: () => void;
}

/** One tab with its close button, the hover pill when the pointer rests on it and the underline when open. */
function ClosableTab({ tab, open, hovered, slideId, onHover, onClose }: ClosableTabProps) {
  return (
    // Its own stacking context, so the hover pill sits under the tab but over the app bar.
    <div className="group/draft relative isolate flex shrink-0 items-center" onMouseEnter={onHover}>
      {hovered && (
        <motion.span
          layoutId={`${slideId}-hover`}
          transition={SLIDE}
          className="absolute inset-x-0 inset-y-0.5 -z-10 rounded-md bg-(--hover)"
        />
      )}
      {/* The pill shows hover, so the trigger's own hover fill stays off. */}
      <TabsTrigger
        value={tab.value}
        className="h-8 max-w-48 flex-none border-0 pr-1 pl-2.5 after:hidden hover:bg-transparent! focus-visible:outline-0"
      >
        <span className="truncate">{tab.label}</span>
      </TabsTrigger>
      {/* Not inside the tab, which is a button itself. Shows on the open tab and on hover. */}
      <span className="mr-1 opacity-0 group-hover/draft:opacity-100 has-focus-visible:opacity-100 group-has-data-[state=active]/draft:opacity-100 [&_button]:size-5">
        <AppButton variant="icon" label={tab.closeLabel} onClick={onClose}>
          <XIcon aria-hidden className="size-3" />
        </AppButton>
      </span>
      {open && (
        <motion.span
          layoutId={`${slideId}-line`}
          transition={SLIDE}
          className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
        />
      )}
    </div>
  );
}

/**
 * A row of closable tabs, each underlined while open, with a button that adds one and a note at
 * the end. A pill follows the pointer from tab to tab.
 */
export function AppDraftTabs(props: AppDraftTabsProps) {
  const slideId = useId();
  const [hovered, setHovered] = useState<string | null>(null);
  return (
    <MotionConfig reducedMotion="user">
      <Tabs
        value={props.value}
        onValueChange={props.onValueChange}
        activationMode="manual"
        className="flex-row items-center gap-1"
      >
        <TabsList
          variant="line"
          aria-label={props.label}
          onMouseLeave={() => setHovered(null)}
          // Scrolls sideways once the tabs outgrow the page, with no scrollbar in the way.
          className="h-auto! min-w-0 justify-start gap-0 overflow-x-auto p-0 [scrollbar-width:none]"
        >
          {props.tabs.map((tab) => (
            <ClosableTab
              key={tab.value}
              tab={tab}
              open={tab.value === props.value}
              hovered={tab.value === hovered}
              slideId={slideId}
              onHover={() => setHovered(tab.value)}
              onClose={() => props.onClose(tab.value)}
            />
          ))}
        </TabsList>
        <AppButton variant="icon" label={props.addLabel} onClick={props.onAdd}>
          <PlusIcon aria-hidden />
        </AppButton>
        <span aria-live="polite" className="ml-auto shrink-0 text-xs text-muted-foreground">
          {props.status}
        </span>
      </Tabs>
    </MotionConfig>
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
