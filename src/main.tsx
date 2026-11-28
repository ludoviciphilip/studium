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

// Service worker (modo offline) só no webapp. No app desktop ele atrapalhava:
// guardava a interface e os dados da versão anterior e continuava servindo a
// cópia velha depois de uma atualização. Lá ele é desligado e o cache, limpo.
if (tauri) {
  navigator.serviceWorker?.getRegistrations().then(async (regs) => {
    if (!regs.length) return;
    await Promise.all(regs.map((r) => r.unregister()));
    if ("caches" in window) for (const k of await caches.keys()) await caches.delete(k);
    location.reload();
  });
} else {
  import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true }));
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
