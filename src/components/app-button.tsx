import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

const VARIANTS = {
  primary: { variant: "default", size: "default" },
  secondary: { variant: "outline", size: "sm" },
  ghost: { variant: "ghost", size: "sm" },
} as const;

export interface AppButtonProps {
  variant?: keyof typeof VARIANTS;
  /** Makes the button a toggle and says whether it is on. */
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}

export function AppButton({ variant = "primary", pressed, onClick, children }: AppButtonProps) {
  return (
    <Button type="button" {...VARIANTS[variant]} aria-pressed={pressed} onClick={onClick}>
      {children}
    </Button>
  );
}
