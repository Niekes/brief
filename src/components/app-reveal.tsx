import type { ReactNode } from "react";
import { AsciiReveal } from "ascii-reveal";

export interface AppRevealProps {
  /** While true, the content waits as it is, without glyphs; once false, it decodes into place. */
  loading: boolean;
  children: ReactNode;
}

/** Brings drawn letter pages in through a character grid instead of letting them pop in. */
export function AppReveal({ loading, children }: AppRevealProps) {
  return (
    // A fresh mount for each state: the mount reveal runs before the browser paints, so new
    // content never shows undecoded for a frame. Glyphs are black, as they only ever cover the
    // white paper, whatever the theme.
    <AsciiReveal
      key={String(loading)}
      loading={loading}
      shimmer={false}
      origin="top-left"
      className="text-black"
    >
      {children}
    </AsciiReveal>
  );
}
