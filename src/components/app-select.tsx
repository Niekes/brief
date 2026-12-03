import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface AppSelectProps {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
  /** Shown in place of the label, which reaches screen readers only. */
  icon: ReactNode;
}

/** A compact select that shows an icon and the current choice. */
export function AppSelect({ label, options, value, onValueChange, icon }: AppSelectProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Select value={value} onValueChange={onValueChange}>
        {/* The halo alone shows focus: the border keeps its colour. */}
        <SelectTrigger id={id} size="sm" className="focus-visible:border-input">
          {icon}
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
