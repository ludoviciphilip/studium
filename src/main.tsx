import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./estilo.css";
import { aplicarTema } from "./tema";
import { iniciarVerificacaoAutomatica, tauri } from "./desktop";

aplicarTema();

// No app desktop (Tauri), links externos abrem no navegador do sistema.
if (tauri?.opener) {
  document.addEventListener("click", (ev) => {
    const a = (ev.target as HTMLElement).closest("a");
    if (a && a.target === "_blank" && /^https?:/.test(a.href)) {
      ev.preventDefault();
      tauri?.opener?.openUrl(a.href);
    }
  });
  document.documentElement.classList.add("desktop");
}
iniciarVerificacaoAutomatica();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
