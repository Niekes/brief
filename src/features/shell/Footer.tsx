import { useTranslation } from "react-i18next";
import { ISSUES_URL, LICENSE_URL, NPM_URL, REPO_URL, SPONSOR_URL } from "@/lib/links";
import { Wordmark } from "./Wordmark";

const COLUMNS = [
  [
    { label: "sourceCode", href: REPO_URL },
    { label: "reportIssue", href: ISSUES_URL },
    { label: "npmPackage", href: NPM_URL },
    { label: "license", href: LICENSE_URL },
  ],
  [
    { label: "sponsor", href: SPONSOR_URL },
    { label: "star", href: REPO_URL },
  ],
] as const;

/** What brief is, where its project lives and how to support it. Laid out after shadcnspace's footer-12. */
export function Footer({ width }: { width: number }) {
  const { t } = useTranslation();
  return (
    // Room at the bottom for the Dictation button, which floats over the page.
    <footer className="border-t bg-background px-4 pt-10 pb-24">
      {/* As wide as the page, so the footer lines up with the paper's edges. */}
      <div className="mx-auto flex max-w-full flex-col gap-10" style={{ width: `${width}mm` }}>
        <div className="flex flex-col gap-8 sm:flex-row">
          <div className="flex flex-1 flex-col items-start gap-3">
            <Wordmark />
            <p className="text-sm text-muted-foreground">{t("tagline")}</p>
          </div>
          {COLUMNS.map((links) => (
            <ul key={links[0].label} className="flex flex-col gap-2 text-sm sm:w-40">
              {links.map(({ label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener"
                    className="rounded-sm hover:text-primary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {t(label)}
                  </a>
                </li>
              ))}
            </ul>
          ))}
        </div>
        <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>© 2026 Niekes</p>
          <p>{t("localOnly")}</p>
        </div>
      </div>
    </footer>
  );
}
