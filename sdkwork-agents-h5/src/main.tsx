import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import { bootstrap } from "./bootstrap/runtime";
import "./index.css";

/**
 * Legacy hash links (`/#/discover`) are rewritten to history paths
 * (`/discover`) so bookmarks and embeds survive the history-mode switch.
 */
function normalizeLegacyHashRoute(): void {
  if (typeof window === "undefined" || !window.location.hash.startsWith("#/")) {
    return;
  }
  const target = window.location.hash.slice(1);
  window.history.replaceState(null, "", `${target}${window.location.search}`);
}

normalizeLegacyHashRoute();
bootstrap();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
