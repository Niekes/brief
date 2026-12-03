import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface AppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
  /** The buttons at the bottom. */
  actions: ReactNode;
}

/** A modal with a round icon, a title and a one-line description above its content. */
export function AppDialog({
  open,
  onOpenChange,
  icon,
  title,
  description,
  children,
  actions,
}: AppDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // The close button is the primitive's own; give it the same halo as every other control.
        className="max-h-[95dvh] overflow-y-auto *:data-[slot=dialog-close]:focus:ring-[3px] *:data-[slot=dialog-close]:focus:ring-ring/50 *:data-[slot=dialog-close]:focus:ring-offset-0"
      >
        <DialogHeader className="flex-row items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary [&_svg]:size-5">
            {icon}
          </span>
          <div className="grid gap-0.5 text-left">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="text-xs">{description}</DialogDescription>
          </div>
        </DialogHeader>
        {children}
        <DialogFooter>{actions}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
