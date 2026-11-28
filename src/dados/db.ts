import Dexie, { type EntityTable } from "dexie";

/** Um curso na estante. Uma entrada por obra (disciplina); `s` é a edição que a pessoa está seguindo. */
export interface NaEstante {
  o: string;
  s: string;
  status: "estudando" | "quero" | "pausado" | "concluido";
  adicionado: number;
  ultimo?: number;           // última vez que abriu algo do curso
  ultimoItem?: string;
}

export interface Progresso {
  id: string;                // `${slug}|${item}`
  s: string;
  k: string;
  feito: 0 | 1;
  em?: number;
  pos?: number;              // segundos assistidos (para retomar)
  dur?: number;
}

export interface Nota {
  id: string;                // `${slug}|${item}` — item "_" = anotação do curso
  s: string;
  k: string;
  ti: string;                // título do item (cópia, para listar sem carregar o curso)
  texto: string;
  em: number;
}

export interface Trecho {
  id?: number;
  s: string;
  k: string;
  ti: string;
  t: number | null;          // segundo do vídeo
  texto: string;
  cor: string;
  em: number;
}

export interface Favorito { id: string; s: string; k: string; ti: string; em: number }

export interface Sessao { id: string; dia: string; s: string; seg: number }

export interface TrilhaSeguida {
  id: string;                // id da trilha curada, ou "minha-<n>"
  seguida: number;
  propria?: { titulo: string; cor: string; descricao?: string; obras: string[] };
}

export class BancoEstante extends Dexie {
  estante!: EntityTable<NaEstante, "o">;
  progresso!: EntityTable<Progresso, "id">;
  notas!: EntityTable<Nota, "id">;
  trechos!: EntityTable<Trecho, "id">;
  favoritos!: EntityTable<Favorito, "id">;
  sessoes!: EntityTable<Sessao, "id">;
  trilhas!: EntityTable<TrilhaSeguida, "id">;

  constructor() {
    super("studium");
    this.version(1).stores({
      estante: "o, s, status, ultimo",
      progresso: "id, s, feito, em",
      notas: "id, s, em",
      trechos: "++id, s, [s+k], em",
      favoritos: "id, s, em",
      sessoes: "id, dia, s",
      trilhas: "id, seguida",
    });
  }
}

export const db = new BancoEstante();

export const hoje = (d = new Date()) => {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

/** Pede ao navegador para não apagar o IndexedDB quando faltar espaço. */
export async function pedirPersistencia() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* sem suporte: tudo bem */
  }
}

// ---- ações -------------------------------------------------------------

export async function colocarNaEstante(o: string, s: string, status: NaEstante["status"] = "estudando") {
  const atual = await db.estante.get(o);
  if (atual) await db.estante.update(o, { s, status: atual.status === "quero" && status === "estudando" ? status : atual.status });
  else await db.estante.put({ o, s, status, adicionado: Date.now() });
  pedirPersistencia();
}

export async function tocarCurso(o: string, s: string, item?: string) {
  const atual = await db.estante.get(o);
  const agora = Date.now();
  if (atual) await db.estante.update(o, { ultimo: agora, ultimoItem: item ?? atual.ultimoItem });
  else await db.estante.put({ o, s, status: "estudando", adicionado: agora, ultimo: agora, ultimoItem: item });
}

export async function marcarFeito(s: string, k: string, feito: boolean) {
  const id = `${s}|${k}`;
  const atual = await db.progresso.get(id);
  await db.progresso.put({ ...(atual ?? { id, s, k }), feito: feito ? 1 : 0, em: Date.now() });
}

export async function salvarPosicao(s: string, k: string, pos: number, dur: number) {
  const id = `${s}|${k}`;
  const atual = await db.progresso.get(id);
  await db.progresso.put({ ...(atual ?? { id, s, k, feito: 0 }), pos, dur });
}

export async function somarTempo(s: string, seg: number) {
  const dia = hoje();
  const id = `${dia}|${s}`;
  await db.transaction("rw", db.sessoes, async () => {
    const a = await db.sessoes.get(id);
    await db.sessoes.put({ id, dia, s, seg: (a?.seg ?? 0) + seg });
  });
}

export async function alternarFavorito(s: string, k: string, ti: string) {
  const id = `${s}|${k}`;
  if (await db.favoritos.get(id)) await db.favoritos.delete(id);
  else await db.favoritos.put({ id, s, k, ti, em: Date.now() });
}

export async function salvarNota(s: string, k: string, ti: string, texto: string) {
  const id = `${s}|${k}`;
  if (!texto.trim()) await db.notas.delete(id);
  else await db.notas.put({ id, s, k, ti, texto, em: Date.now() });
}

/**
 * Quando o catálogo funde itens repetidos, o curso traz `ant` (chave antiga ->
 * atual). Move progresso, notas, favoritos e trechos para a chave atual, sem
 * sobrescrever o que já existir nela. Roda uma vez por curso/versão do mapa.
 */
export async function migrarChaves(s: string, ant: Record<string, string>) {
  const marca = `migrado:${s}:${Object.keys(ant).length}`;
  if (localStorage.getItem(marca)) return;
  await db.transaction("rw", [db.progresso, db.notas, db.favoritos, db.trechos, db.estante], async () => {
    for (const [velha, nova] of Object.entries(ant)) {
      const de = `${s}|${velha}`, para = `${s}|${nova}`;
      const p = await db.progresso.get(de);
      if (p) {
        const atual = await db.progresso.get(para);
        if (!atual || (!atual.feito && p.feito)) await db.progresso.put({ ...p, id: para, k: nova });
        await db.progresso.delete(de);
      }
      const n = await db.notas.get(de);
      if (n) {
        const atual = await db.notas.get(para);
        await db.notas.put({ ...n, id: para, k: nova, texto: atual ? `${atual.texto}\n\n${n.texto}` : n.texto });
        await db.notas.delete(de);
      }
      const f = await db.favoritos.get(de);
      if (f) {
        await db.favoritos.put({ ...f, id: para, k: nova });
        await db.favoritos.delete(de);
      }
      await db.trechos.where("[s+k]").equals([s, velha]).modify({ k: nova });
      const na = await db.estante.where("s").equals(s).first();
      if (na?.ultimoItem === velha) await db.estante.update(na.o, { ultimoItem: nova });
    }
  });
  localStorage.setItem(marca, "1");
}

// ---- backup ------------------------------------------------------------

const TABELAS = ["estante", "progresso", "notas", "trechos", "favoritos", "sessoes", "trilhas"] as const;

export async function exportar() {
  const dados: Record<string, unknown[]> = {};
  for (const t of TABELAS) dados[t] = await db.table(t).toArray();
  return { app: "studium", versao: 1, exportado: new Date().toISOString(), dados };
}

export async function importar(json: { app?: string; dados?: Record<string, unknown[]> }, substituir: boolean) {
  if (json.app !== "studium" || !json.dados) throw new Error("Este arquivo não é um backup do Studium.");
  await db.transaction("rw", TABELAS.map((t) => db.table(t)), async () => {
    for (const t of TABELAS) {
      const linhas = json.dados![t] ?? [];
      if (substituir) await db.table(t).clear();
      await db.table(t).bulkPut(linhas);
    }
  });
}

export async function apagarTudo() {
  await db.transaction("rw", TABELAS.map((t) => db.table(t)), async () => {
    for (const t of TABELAS) await db.table(t).clear();
  });
}
