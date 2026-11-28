import { useLiveQuery } from "dexie-react-hooks";
import { db, hoje, type NaEstante, type Progresso, type TrilhaSeguida } from "./db";
import { edicaoPadrao, totalDoProgresso, type Indice } from "./catalogo";
import type { Trilha } from "./tipos";

export const useEstante = () => useLiveQuery(() => db.estante.toArray(), [], [] as NaEstante[]);

export function useEstanteMapa() {
  const l = useEstante();
  return new Map(l.map((e) => [e.o, e]));
}

export function useProgressoEdicao(s?: string) {
  const l = useLiveQuery(() => (s ? db.progresso.where("s").equals(s).toArray() : []), [s], [] as Progresso[]);
  return new Map(l.map((p) => [p.k, p]));
}

/** slug -> quantos itens concluídos */
export function useFeitos() {
  const l = useLiveQuery(() => db.progresso.where("feito").equals(1).toArray(), [], [] as Progresso[]);
  const m = new Map<string, number>();
  for (const p of l) m.set(p.s, (m.get(p.s) ?? 0) + 1);
  return m;
}

export function useFavoritosEdicao(s?: string) {
  const l = useLiveQuery(() => (s ? db.favoritos.where("s").equals(s).toArray() : []), [s], []);
  return new Set(l.map((f) => f.k));
}

export function useNotasEdicao(s?: string) {
  const l = useLiveQuery(() => (s ? db.notas.where("s").equals(s).toArray() : []), [s], []);
  return new Map(l.map((n) => [n.k, n]));
}

export function useTrechosEdicao(s?: string) {
  const l = useLiveQuery(() => (s ? db.trechos.where("s").equals(s).toArray() : []), [s], []);
  const m = new Map<string, number>();
  for (const t of l) m.set(t.k, (m.get(t.k) ?? 0) + 1);
  return m;
}

export const useTrilhasSeguidas = () =>
  useLiveQuery(() => db.trilhas.orderBy("seguida").toArray(), [], [] as TrilhaSeguida[]);

/** Progresso de uma obra: edição seguida (ou a recomendada), fração 0–1. */
export function progressoObra(
  ind: Indice, k: string, estante: Map<string, NaEstante>, feitos: Map<string, number>
) {
  const obra = ind.obra.get(k);
  if (!obra) return { frac: 0, slug: undefined as string | undefined, concluido: false, feitos: 0, total: 0 };
  const na = estante.get(k);
  const slug = na?.s ?? edicaoPadrao(ind, obra);
  const e = ind.edicao.get(slug);
  const total = e ? totalDoProgresso(e) : 0;
  const f = feitos.get(slug) ?? 0;
  const concluido = na?.status === "concluido";
  return { frac: concluido ? 1 : total ? Math.min(1, f / total) : 0, slug, concluido, feitos: f, total };
}

export function progressoTrilha(
  ind: Indice, tr: Trilha, estante: Map<string, NaEstante>, feitos: Map<string, number>
) {
  const passos = tr.blocos.flatMap((b) => b.passos);
  const obrig = passos.filter((p) => !p.opcional);
  const conta = obrig.length ? obrig : passos;
  let soma = 0;
  let concluidos = 0;
  let proximo: string | undefined;
  for (const p of passos) {
    const pr = progressoObra(ind, p.obra, estante, feitos);
    if (conta.includes(p)) {
      soma += pr.frac;
      if (pr.frac >= 0.999) concluidos++;
    }
    if (!proximo && !p.opcional && pr.frac < 0.999) proximo = p.obra;
  }
  return { frac: conta.length ? soma / conta.length : 0, concluidos, total: conta.length, proximo };
}

/** Transforma uma trilha própria (lista de obras) no mesmo formato das curadas. */
export function trilhaPropria(t: TrilhaSeguida): Trilha | null {
  if (!t.propria) return null;
  return {
    id: t.id,
    titulo: t.propria.titulo,
    descricao: t.propria.descricao,
    cor: t.propria.cor,
    propria: true,
    blocos: [{ titulo: "Cursos", passos: t.propria.obras.map((o) => ({ nums: [o], obra: o })) }],
  };
}

export function useEstatisticas() {
  return useLiveQuery(async () => {
    const sessoes = await db.sessoes.toArray();
    const porDia = new Map<string, number>();
    for (const s of sessoes) porDia.set(s.dia, (porDia.get(s.dia) ?? 0) + s.seg);
    const concluidas = await db.progresso.where("feito").equals(1).toArray();
    for (const p of concluidas) {
      if (!p.em) continue;
      const d = hoje(new Date(p.em));
      if (!porDia.has(d)) porDia.set(d, 1); // marcar algo como feito conta como dia de estudo
    }
    // sequência: dias seguidos até hoje (ou até ontem, se hoje ainda não estudou)
    let seq = 0;
    const d = new Date();
    if (!porDia.has(hoje(d))) d.setDate(d.getDate() - 1);
    while (porDia.has(hoje(d))) {
      seq++;
      d.setDate(d.getDate() - 1);
    }
    const semana = new Date();
    semana.setDate(semana.getDate() - 6);
    let segSemana = 0;
    for (const [dia, seg] of porDia) if (dia >= hoje(semana)) segSemana += seg;
    const umaSemana = Date.now() - 7 * 864e5;
    return {
      porDia,
      sequencia: seq,
      segSemana,
      aulasSemana: concluidas.filter((p) => (p.em ?? 0) >= umaSemana).length,
      aulasTotal: concluidas.length,
    };
  }, []);
}
