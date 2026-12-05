import { useTranslation } from "react-i18next";
import { Toaster } from "@yusufceng1z/ding-react";

/** Where the app's toasts show, at the top centre; their colours are in src/index.css. */
export function AppToaster() {
  const { t } = useTranslation();
  return (
    <Toaster position="top-center" labels={{ region: t("notifications"), dismiss: t("dismiss") }} />
  );
}
