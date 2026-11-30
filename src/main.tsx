import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { addInterToDocument } from "./lib/fonts/inter";
import "./index.css";

addInterToDocument();

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
