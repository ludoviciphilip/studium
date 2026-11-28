import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./estilo.css";
import { aplicarTema } from "./tema";

aplicarTema();

// No app desktop (Tauri), links externos abrem no navegador do sistema.
const tauri = (window as unknown as { __TAURI__?: { opener?: { openUrl(u: string): Promise<void> } } }).__TAURI__;
if (tauri?.opener) {
  document.addEventListener("click", (ev) => {
    const a = (ev.target as HTMLElement).closest("a");
    if (a && a.target === "_blank" && /^https?:/.test(a.href)) {
      ev.preventDefault();
      tauri.opener!.openUrl(a.href);
    }
  });
  document.documentElement.classList.add("desktop");
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
