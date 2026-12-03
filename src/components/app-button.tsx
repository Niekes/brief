import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

const VARIANTS = {
  primary: { variant: "default", size: "default" },
  // The halo alone shows focus: the border keeps its colour instead of turning to the ring's.
  // As tall as primary, since the two sit side by side.
  secondary: { variant: "outline", size: "default", className: "focus-visible:border-input" },
  ghost: { variant: "ghost", size: "sm" },
  icon: { variant: "ghost", size: "icon-sm" },
} as const;

export interface AppButtonProps {
  variant?: keyof typeof VARIANTS;
  /** Makes the button a toggle and says whether it is on. */
  pressed?: boolean;
  disabled?: boolean;
  /** The accessible name and tooltip, for a button that shows only an icon. */
  label?: string;
  /** Makes the button a link that opens this address in a new tab. */
  href?: string;
  onClick?: () => void;
  children: ReactNode;
}

export function AppButton({
  variant = "primary",
  pressed,
  disabled,
  label,
  href,
  onClick,
  children,
}: AppButtonProps) {
  const common = { ...VARIANTS[variant], "aria-label": label, title: label };
  if (href) {
    return (
      <Button {...common} asChild>
        <a href={href} target="_blank" rel="noopener">
          {children}
        </a>
      </Button>
    );
  }
  return (
    <Button type="button" {...common} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
      {children}
    </Button>
  );
}
