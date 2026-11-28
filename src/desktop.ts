// Ponte com o app desktop (Tauri). No navegador tudo aqui vira no-op.
import { useEffect, useState } from "react";

interface Tauri {
  core: { invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> };
  event: { listen<T>(ev: string, cb: (e: { payload: T }) => void): Promise<() => void> };
  opener?: { openUrl(u: string): Promise<void> };
}
export const tauri = (window as unknown as { __TAURI__?: Tauri }).__TAURI__;
export const ehDesktop = !!tauri;

export const PAGINA_RELEASES = "https://github.com/ludoviciphilip/studium/releases/latest";

export interface Novidade { versao: string; notas?: string | null; data?: string | null; pode_instalar: boolean }

export type EstadoAtualizacao =
  | { fase: "parado" }
  | { fase: "verificando" }
  | { fase: "em-dia"; quando: number }
  | { fase: "disponivel"; nova: Novidade }
  | { fase: "baixando"; nova: Novidade; baixado: number; total?: number }
  | { fase: "erro"; msg: string };

// Estado global simples (um app, uma janela).
let estado: EstadoAtualizacao = { fase: "parado" };
const ouvintes = new Set<(e: EstadoAtualizacao) => void>();
function mudar(e: EstadoAtualizacao) {
  estado = e;
  ouvintes.forEach((f) => f(e));
}

export function useAtualizacao() {
  const [e, setE] = useState(estado);
  useEffect(() => {
    ouvintes.add(setE);
    return () => void ouvintes.delete(setE);
  }, []);
  return e;
}

export const autoVerificar = () => localStorage.getItem("atualizarAuto") !== "0";
export const definirAutoVerificar = (v: boolean) => localStorage.setItem("atualizarAuto", v ? "1" : "0");

export async function versaoApp(): Promise<string | null> {
  return tauri ? tauri.core.invoke<string>("versao_app") : null;
}

export async function verificar(silencioso = false) {
  if (!tauri) return;
  mudar({ fase: "verificando" });
  try {
    const nova = await tauri.core.invoke<Novidade | null>("verificar_atualizacao");
    localStorage.setItem("ultimaVerificacao", String(Date.now()));
    if (nova && localStorage.getItem("versaoIgnorada") === nova.versao && silencioso) mudar({ fase: "em-dia", quando: Date.now() });
    else mudar(nova ? { fase: "disponivel", nova } : { fase: "em-dia", quando: Date.now() });
  } catch (err) {
    // offline ou GitHub fora: em verificação silenciosa, não incomoda (mas fica registrado)
    localStorage.setItem("ultimoErroAtualizacao", `${new Date().toLocaleString("pt-BR")}: ${err}`);
    mudar(silencioso ? { fase: "parado" } : { fase: "erro", msg: String(err) });
  }
}

export async function instalar(nova: Novidade) {
  if (!tauri) return;
  if (!nova.pode_instalar) {
    tauri.opener?.openUrl(PAGINA_RELEASES);
    return;
  }
  mudar({ fase: "baixando", nova, baixado: 0 });
  const parar = await tauri.event.listen<[number, number | null]>("atualizacao-progresso", ({ payload }) =>
    mudar({ fase: "baixando", nova, baixado: payload[0], total: payload[1] ?? undefined })
  );
  try {
    await tauri.core.invoke("instalar_atualizacao"); // reinicia o app ao terminar
  } catch (err) {
    mudar({ fase: "erro", msg: String(err) });
  } finally {
    parar();
  }
}

export function ignorar(nova: Novidade) {
  localStorage.setItem("versaoIgnorada", nova.versao);
  mudar({ fase: "parado" });
}

/** Ao abrir o app e a cada 6 h. */
export function iniciarVerificacaoAutomatica() {
  if (!tauri || !autoVerificar()) return;
  setTimeout(() => verificar(true), 4000);
  setInterval(() => autoVerificar() && verificar(true), 6 * 3600 * 1000);
}
