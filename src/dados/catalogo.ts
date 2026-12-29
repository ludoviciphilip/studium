import { useEffect, useState } from "react";
import type { Catalogo, Curso, Edicao, Obra, Trilha } from "./tipos";
import { migrarChaves } from "./db";

const BASE = import.meta.env.BASE_URL;
// No app desktop os dados vêm embutidos na versão instalada. Para trilhas novas e
// a atualização semanal do catálogo chegarem sem precisar de versão nova, o app
// busca primeiro a cópia publicada no site e só usa a embutida se estiver
// offline (ou o site falhar).
const SITE = "https://ludoviciphilip.github.io/studium/";
const ehDesktop = !!(window as unknown as { __TAURI__?: unknown }).__TAURI__;

async function buscarDados(caminho: string): Promise<Response> {
  if (ehDesktop) {
    try {
      const r = await fetch(SITE + caminho, { signal: AbortSignal.timeout(8000) });
      if (r.ok) return r;
    } catch {
      /* offline: cai para a cópia embutida */
    }
  }
  return fetch(BASE + caminho);
}

let catalogoP: Promise<Indice> | null = null;
const cursosCache = new Map<string, Promise<Curso>>();
let trilhasP: Promise<Trilha[]> | null = null;

export interface Indice {
  cat: Catalogo;
  edicao: Map<string, Edicao>;
  obra: Map<string, Obra>;
  busca: { obra: Obra; texto: string; nums: string; titulo: string; profs: string }[];
  departamentos: { id: string; nome: string; n: number }[];
}

export const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function indexar(cat: Catalogo): Indice {
  const edicao = new Map(cat.edicoes.map((e) => [e.s, e]));
  const obra = new Map(cat.obras.map((o) => [o.k, o]));
  const busca = cat.obras.map((o) => {
    const eds = o.eds.map((s) => edicao.get(s)!).filter(Boolean);
    const texto = normalizar(
      [o.t, ...eds.map((e) => e.t), ...eds.flatMap((e) => e.p), ...eds.flatMap((e) => e.tp), ...eds.flatMap((e) => e.dep)].join(" | ")
    );
    const nums = normalizar([o.k, ...o.nums, ...eds.flatMap((e) => e.x)].join(" "));
    const titulo = " " + normalizar(o.t).replace(/[^a-z0-9]+/g, " ") + " ";
    const profs = " " + normalizar(eds.flatMap((e) => e.p).join(" ")).replace(/[^a-z0-9]+/g, " ") + " ";
    return { obra: o, texto, nums, titulo, profs };
  });
  const deps = new Map<string, { id: string; nome: string; n: number }>();
  for (const o of cat.obras) {
    const e = edicao.get(o.eds[0]);
    e?.dn.forEach((id, i) => {
      const d = deps.get(id) ?? { id, nome: e.dep[i], n: 0 };
      d.n++;
      deps.set(id, d);
    });
  }
  const departamentos = [...deps.values()].sort((a, b) =>
    a.id.localeCompare(b.id, "en", { numeric: true })
  );
  return { cat, edicao, obra, busca, departamentos };
}

export function carregarCatalogo(): Promise<Indice> {
  catalogoP ??= buscarDados("data/catalogo.json")
    .then((r) => {
      if (!r.ok) throw new Error(`catálogo: HTTP ${r.status}`);
      return r.json();
    })
    .then(indexar);
  return catalogoP;
}

export function carregarCurso(slug: string): Promise<Curso> {
  let p = cursosCache.get(slug);
  if (!p) {
    p = buscarDados(`data/cursos/${slug}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`curso ${slug}: HTTP ${r.status}`);
        return r.json() as Promise<Curso>;
      })
      .then(async (c) => {
        if (c.ant) await migrarChaves(slug, c.ant).catch(() => undefined);
        return c;
      });
    p.catch(() => cursosCache.delete(slug));
    cursosCache.set(slug, p);
  }
  return p;
}

export function carregarTrilhas(): Promise<Trilha[]> {
  trilhasP ??= buscarDados("data/trilhas.json").then((r) => (r.ok ? r.json() : []));
  return trilhasP;
}

// Vídeos com áudio em português no YouTube (pipeline/dublados.py). Opcional: sem o arquivo, ninguém ganha selo.
let dubladosP: Promise<Set<string>> | null = null;
export function carregarDublados(): Promise<Set<string>> {
  dubladosP ??= buscarDados("data/dublados.json")
    .then((r) => (r.ok ? r.json() : { pt: [] }))
    .then((d: { pt: string[] }) => new Set(d.pt))
    .catch(() => new Set<string>());
  return dubladosP;
}

export const legendaPtLigada = () => localStorage.getItem("legendaPt") === "1";
export const definirLegendaPt = (v: boolean) => localStorage.setItem("legendaPt", v ? "1" : "0");

function usePromessa<T>(f: (() => Promise<T>) | null, deps: unknown[]): { dado?: T; erro?: string } {
  const [st, setSt] = useState<{ dado?: T; erro?: string }>({});
  useEffect(() => {
    if (!f) return;
    let vivo = true;
    setSt({});
    f().then(
      (dado) => vivo && setSt({ dado }),
      (e) => vivo && setSt({ erro: String(e?.message ?? e) })
    );
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return st;
}

export const useCatalogo = () => usePromessa(carregarCatalogo, []);
export const useCurso = (slug?: string) => usePromessa(slug ? () => carregarCurso(slug) : null, [slug]);
export const useDublados = () => usePromessa(carregarDublados, []);
export const useTrilhas = () => usePromessa(carregarTrilhas, []);

// ---- busca --------------------------------------------------------------

export interface Filtros {
  video?: boolean;
  scholar?: boolean;
  nivel?: "" | "undergraduate" | "graduate";
  dep?: string;
}

export function buscar(ind: Indice, consulta: string, filtros: Filtros, limite = 120): Obra[] {
  const q = normalizar(consulta.trim());
  const termos = q.split(/\s+/).filter(Boolean);
  const res: { o: Obra; nota: number }[] = [];
  for (const b of ind.busca) {
    const e = ind.edicao.get(b.obra.eds[0])!;
    if (filtros.video && !b.obra.eds.some((s) => (ind.edicao.get(s)?.c.videos ?? 0) >= 3)) continue;
    if (filtros.scholar && !b.obra.eds.some((s) => ind.edicao.get(s)?.sc)) continue;
    if (filtros.nivel && !e.nv.includes(filtros.nivel)) continue;
    if (filtros.dep && !e.dn.includes(filtros.dep)) continue;
    let nota = 0;
    if (termos.length) {
      for (const t of termos) {
        if (b.nums.split(" ").includes(t)) nota += 50;
        else if (b.nums.includes(t) && /\d/.test(t)) nota += 20;
        else if (b.titulo.includes(` ${t} `)) nota += 12;
        else if (b.profs.includes(` ${t} `)) nota += 11;
        else if (b.titulo.includes(` ${t}`)) nota += 7;
        else if (b.texto.includes(t)) nota += 3;
        else {
          nota = -1;
          break;
        }
      }
      if (nota < 0) continue;
      if (b.titulo.trim() === q) nota += 30;
    }
    // desempate: cursos com vídeo e com várias edições primeiro
    nota += (e.c.videos ? 2 : 0) + Math.min(b.obra.eds.length, 4) * 0.2;
    res.push({ o: b.obra, nota });
  }
  res.sort((a, b) => b.nota - a.nota);
  return res.slice(0, limite).map((r) => r.o);
}

// ---- formatação ------------------------------------------------------------

const SEM: Record<string, string> = {
  Fall: "2º sem.", Spring: "1º sem.", Summer: "verão", "January IAP": "IAP", IAP: "IAP",
};
// Edição padrão de cada disciplina: a "mais completa" vem primeiro em obra.eds
// (ordem do pipeline); quem preferir pode trocar, em Ajustes, para a mais recente.
export type PreferenciaEdicao = "completa" | "recente";
const ORDEM_SEM: Record<string, number> = { january: 0, iap: 0, spring: 1, summer: 2, fall: 3 };
export const preferenciaEdicao = (): PreferenciaEdicao =>
  localStorage.getItem("edicaoPadrao") === "recente" ? "recente" : "completa";
export const definirPreferenciaEdicao = (p: PreferenciaEdicao) => localStorage.setItem("edicaoPadrao", p);

export function maisRecente(ind: Indice, obra: Obra): string {
  let melhor = obra.eds[0];
  let nota = -1;
  for (const s of obra.eds) {
    const e = ind.edicao.get(s);
    if (!e) continue;
    const n = (e.a ?? 0) * 10 + (ORDEM_SEM[(e.sem || "").toLowerCase()] ?? 1);
    if (n > nota) { nota = n; melhor = s; }
  }
  return melhor;
}

/** A edição que o app abre quando a disciplina não está na sua estante. */
export const edicaoPadrao = (ind: Indice, obra: Obra): string =>
  preferenciaEdicao() === "recente" ? maisRecente(ind, obra) : obra.eds[0];

export const rotuloEdicao = (e: Edicao) =>
  [e.sc ? "Scholar" : null, e.a ? `${e.a}` : null, e.sem ? SEM[e.sem] ?? e.sem : null]
    .filter(Boolean)
    .join(" · ");

export const urlCapa = (e?: Edicao) => e?.img ?? undefined;

export function tempo(seg: number) {
  seg = Math.max(0, Math.floor(seg));
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

export function duracaoHumana(seg: number) {
  const h = Math.floor(seg / 3600);
  const m = Math.round((seg % 3600) / 60);
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

/** Itens que contam para a barra de progresso: as aulas, ou tudo se o curso não tiver aulas. */
export function itensDoProgresso(c: Curso) {
  const aulas = c.secoes.find((s) => s.id === "aulas");
  return aulas ? aulas.itens : c.secoes.flatMap((s) => s.itens);
}

export function totalDoProgresso(e: Edicao) {
  const c = e.c ?? {};
  if (c.aulas) return c.aulas;
  return Object.entries(c).filter(([k]) => k !== "videos").reduce((a, [, v]) => a + v, 0);
}
