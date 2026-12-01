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
      options: { value: string; label: string }[];
      onChange: (value: string) => void;
      disabled?: boolean;
    }
  | { kind: "sub"; label: string; entries: AppMenuEntry[]; disabled?: boolean }
  | { kind: "label"; label: string }
  | { kind: "separator" };

export interface AppMenubarProps {
  menus: { label: string; entries: AppMenuEntry[] }[];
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
            <MenubarRadioItem key={o.value} value={o.value} disabled={entry.disabled}>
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

/** A row of menus, each a list of commands, choices and submenus. */
export function AppMenubar({ menus }: AppMenubarProps) {
  return (
    <Menubar>
      {menus.map((menu) => (
        <MenubarMenu key={menu.label}>
          <MenubarTrigger>{menu.label}</MenubarTrigger>
          <MenubarContent>
            <Entries entries={menu.entries} />
          </MenubarContent>
        </MenubarMenu>
      ))}
    </Menubar>
  );
}
