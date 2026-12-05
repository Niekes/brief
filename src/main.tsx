import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AppToaster } from "./components/app-toaster";
import { DictationButton } from "./features/dictation/DictationButton";
import "./index.css";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <App />
    {/* Floats over the page, outside its layout. */}
    <DictationButton />
    <AppToaster />
  </StrictMode>,
);
