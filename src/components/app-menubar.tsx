import type { FocusEvent, ReactNode } from "react";
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "@/components/ui/menubar";

export type AppMenuEntry =
  | { kind: "item"; label: string; onSelect: () => void; disabled?: boolean }
  | { kind: "check"; label: string; checked: boolean; onChange: () => void; disabled?: boolean }
  | {
      kind: "radio";
      value: string;
      /** `font` is a CSS font family to set the label in; the app's own font fills in. */
      options: { value: string; label: string; font?: string }[];
      onChange: (value: string) => void;
      disabled?: boolean;
    }
  | { kind: "sub"; label: string; entries: AppMenuEntry[]; disabled?: boolean }
  | { kind: "label"; label: string }
  | { kind: "separator" };

export interface AppMenubarProps {
  menus: { label: string; entries: AppMenuEntry[] }[];
  /** Sits at the bar's right end, in its box but not one of its menus. */
  end?: ReactNode;
}

function Entry({ entry }: { entry: AppMenuEntry }) {
  switch (entry.kind) {
    case "item":
      return (
        <MenubarItem disabled={entry.disabled} onSelect={entry.onSelect}>
          {entry.label}
        </MenubarItem>
      );
    case "check":
      return (
        <MenubarCheckboxItem
          checked={entry.checked}
          disabled={entry.disabled}
          onCheckedChange={entry.onChange}
        >
          {entry.label}
        </MenubarCheckboxItem>
      );
    case "radio":
      return (
        <MenubarRadioGroup value={entry.value} onValueChange={entry.onChange}>
          {entry.options.map((o) => (
            <MenubarRadioItem
              key={o.value}
              value={o.value}
              disabled={entry.disabled}
              style={o.font ? { fontFamily: `${o.font}, var(--font-sans)` } : undefined}
            >
              {o.label}
            </MenubarRadioItem>
          ))}
        </MenubarRadioGroup>
      );
    case "sub":
      return (
        <MenubarSub>
          <MenubarSubTrigger disabled={entry.disabled}>{entry.label}</MenubarSubTrigger>
          <MenubarSubContent>
            <Entries entries={entry.entries} />
          </MenubarSubContent>
        </MenubarSub>
      );
    case "label":
      return <MenubarLabel>{entry.label}</MenubarLabel>;
    case "separator":
      return <MenubarSeparator />;
  }
}

function Entries({ entries }: { entries: AppMenuEntry[] }) {
  // Entries have no ids; their order never changes while a menu is open.
  return entries.map((entry, i) => <Entry key={i} entry={entry} />);
}

/**
 * Tab and Shift+Tab into the menubar land on its first menu, as the WAI-ARIA menubar pattern asks;
 * Radix would return to the menu used last. Focus coming back from an open menu stays where it lands.
 */
function focusFirstMenu(e: FocusEvent<HTMLDivElement>) {
  const from = e.relatedTarget;
  if (
    // React also bubbles focus up from the open menus, which are portalled outside the bar.
    !e.currentTarget.contains(e.target) ||
    !(from instanceof Element) ||
    e.currentTarget.contains(from) ||
    from.closest('[role="menu"]')
  ) {
    return;
  }
  // Radix skips its own entry focus once the event is marked handled.
  e.preventDefault();
  e.currentTarget.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
}

/**
 * A box as wide as its container: a row of menus, each a list of commands, choices and submenus,
 * and `end` on the right. Where the row is too narrow, `end` moves to a second line, still on the right.
 */
export function AppMenubar({ menus, end }: AppMenubarProps) {
  return (
    // The box is the Menubar's own look, drawn here so `end` shares it without joining the menubar.
    <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border bg-background p-1 shadow-xs">
      <Menubar className="h-auto border-0 p-0 shadow-none" onFocus={focusFirstMenu}>
        {menus.map((menu) => (
          <MenubarMenu key={menu.label}>
            <MenubarTrigger>{menu.label}</MenubarTrigger>
            <MenubarContent>
              <Entries entries={menu.entries} />
            </MenubarContent>
          </MenubarMenu>
        ))}
      </Menubar>
      <div className="ml-auto">{end}</div>
    </div>
  );
}
