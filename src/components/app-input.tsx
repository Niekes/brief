import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AppInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** A compact text input; its label reaches screen readers only. Focusing it selects its text, so typing replaces it. */
export function AppInput({ label, value, onChange }: AppInputProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.select()}
        // The halo alone shows focus: the border keeps its colour.
        className="focus-visible:border-input"
      />
    </div>
  );
}
