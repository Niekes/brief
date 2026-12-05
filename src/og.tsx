import { createRoot } from "react-dom/client";
import { Wordmark } from "@/features/shell/Wordmark";
import "./index.css";

// scripts/og.ts hands over the Editor screenshot as a data URL.
const { editorShot } = window as unknown as { editorShot: string };

/** The link preview card that `pnpm og` screenshots into public/og.png. */
createRoot(document.getElementById("root") as HTMLElement).render(
  <div
    style={{
      backgroundColor: "var(--background)",
      color: "var(--foreground)",
      display: "flex",
      height: "100%",
      padding: "72px",
      width: "100%",
    }}
  >
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        justifyContent: "space-between",
        paddingRight: "56px",
      }}
    >
      <div style={{ display: "flex", fontSize: "28px", fontWeight: 600 }}>
        <Wordmark />
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "block",
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: "-0.03em",
            lineClamp: 3,
            lineHeight: 1.05,
            maxWidth: "560px",
            wordBreak: "break-word",
          }}
        >
          DIN 5008 business letters as PDF
        </div>
        <div
          style={{
            color: "var(--muted-foreground)",
            display: "block",
            fontSize: "30px",
            lineClamp: 2,
            lineHeight: 1.4,
            marginTop: "24px",
            maxWidth: "520px",
            wordBreak: "break-word",
          }}
        >
          Type straight onto the page, export a PDF. No account, no upload.
        </div>
      </div>

      <div
        style={{
          alignSelf: "flex-start",
          backgroundColor: "var(--primary)",
          borderRadius: "999px",
          color: "var(--primary-foreground)",
          fontSize: "32px",
          fontWeight: 700,
          padding: "14px 32px",
        }}
      >
        Free
      </div>
    </div>

    <div
      style={{
        backgroundColor: "var(--card)",
        backgroundImage: `url(${editorShot})`,
        backgroundPosition: "top left",
        backgroundSize: "cover",
        border: "1px solid var(--border)",
        borderRadius: "28px",
        display: "flex",
        height: "100%",
        width: "486px",
      }}
    />
  </div>,
);
