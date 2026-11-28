import { memo, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buscar, edicaoPadrao, rotuloEdicao, type Filtros, type Indice } from "../dados/catalogo";
import { progressoObra, useEstanteMapa, useFeitos } from "../dados/hooks";
import { Capa } from "../componentes/Capa";
import { Icone } from "../componentes/Icone";
import { ComCatalogo } from "./comum";
import type { Obra } from "../dados/tipos";

// Clássicos do OCW para a tela inicial da busca.
const DESTAQUES = ["6.100A", "18.06", "14.01", "8.01", "18.01", "6.1210", "18.02", "14.02", "8.04", "6.4100", "15.401", "18.03"];

export function Explorar() {
  return <ComCatalogo filho={(ind) => <ExplorarInner ind={ind} />} />;
}

function ExplorarInner({ ind }: { ind: Indice }) {
  const [params, setParams] = useSearchParams();
  // O texto do campo vive em estado local (a digitação não espera nada); a busca
  // e a URL só acompanham depois de uma pausa curta na digitação.
  const [texto, setTexto] = useState(params.get("q") ?? "");
  const q = useAdiado(texto, 180);
  const [limite, setLimite] = useState(48);
  const filtros: Filtros = {
    video: params.get("video") === "1",
    scholar: params.get("sc") === "1",
    nivel: (params.get("nivel") as Filtros["nivel"]) ?? "",
    dep: params.get("dep") ?? "",
  };
  const qAdiada = useDeferredValue(q);
  const qUrl = params.get("q") ?? "";
  useEffect(() => {
    setLimite(48);
    if (qUrl !== q) mudar("q", q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  // URL mudou por fora (voltar, link): o campo acompanha
  useEffect(() => {
    if (qUrl !== q) setTexto(qUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qUrl]);
  const algum = qAdiada || filtros.video || filtros.scholar || filtros.nivel || filtros.dep;
  const resultados = useMemo(
    () => (algum ? buscar(ind, qAdiada, filtros) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ind, qAdiada, filtros.video, filtros.scholar, filtros.nivel, filtros.dep]
  );
  const visiveis = useMemo(() => resultados.slice(0, limite), [resultados, limite]);
  const destaques = useMemo(() => DESTAQUES.map((k) => ind.obra.get(k)).filter((o): o is Obra => !!o), [ind]);
  const mudar = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  return (
    <div className="pagina">
      <header className="cabecalho">
        <h1>Explorar</h1>
        <p className="mudo">{ind.cat.obras.length.toLocaleString("pt-BR")} disciplinas, {ind.cat.edicoes.length.toLocaleString("pt-BR")} edições publicadas. As edições da mesma disciplina aparecem juntas.</p>
      </header>
      <div className="busca">
        <Icone nome="explorar" />
        <input
          autoFocus
          type="search"
          value={texto}
          placeholder="Número, título, professor ou tema — ex.: 18.06, microeconomics, Strang"
          onChange={(e) => setTexto(e.target.value)}
        />
      </div>
      <div className="filtros">
        <label className={"chip" + (filtros.video ? " ativo" : "")}>
          <input type="checkbox" checked={filtros.video} onChange={(e) => mudar("video", e.target.checked ? "1" : "")} /> Com vídeo-aulas
        </label>
        <label className={"chip" + (filtros.scholar ? " ativo" : "")} title="Cursos reorganizados pelo MIT para estudo independente">
          <input type="checkbox" checked={filtros.scholar} onChange={(e) => mudar("sc", e.target.checked ? "1" : "")} /> OCW Scholar
        </label>
        <select value={filtros.nivel} onChange={(e) => mudar("nivel", e.target.value)} className="chip">
          <option value="">Graduação e pós</option>
          <option value="undergraduate">Graduação</option>
          <option value="graduate">Pós-graduação</option>
        </select>
        <select value={filtros.dep} onChange={(e) => mudar("dep", e.target.value)} className="chip">
          <option value="">Todos os departamentos</option>
          {ind.departamentos.map((d) => (
            <option key={d.id} value={d.id}>{d.id} · {d.nome} ({d.n})</option>
          ))}
        </select>
      </div>

      {algum ? (
        <>
          <p className="mudo contagem">{resultados.length >= 120 ? "120+ resultados — refine a busca" : `${resultados.length} resultado${resultados.length === 1 ? "" : "s"}`}</p>
          <ListaObras ind={ind} obras={visiveis} />
          {resultados.length > limite && (
            <button className="botao largo mais-resultados" onClick={() => setLimite((l) => l + 48)}>
              Mostrar mais {Math.min(48, resultados.length - limite)}
            </button>
          )}
        </>
      ) : (
        <>
          <h2 className="secao-titulo">Clássicos para começar</h2>
          <ListaObras ind={ind} obras={destaques} />
          <h2 className="secao-titulo">Departamentos</h2>
          <div className="departamentos">
            {ind.departamentos.filter((d) => d.n >= 5).map((d) => (
              <button key={d.id} className="departamento" onClick={() => mudar("dep", d.id)}>
                <b>{d.id}</b>
                <span>{d.nome}</span>
                <small>{d.n}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function useAdiado<T>(valor: T, ms: number): T {
  const [v, setV] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return v;
}

export const ListaObras = memo(function ListaObras({ ind, obras }: { ind: Indice; obras: Obra[] }) {
  const estante = useEstanteMapa();
  const feitos = useFeitos();
  return (
    <div className="lista-obras">
      {obras.map((o) => {
        const na = estante.get(o.k);
        const e = ind.edicao.get(na?.s ?? edicaoPadrao(ind, o))!;
        const p = progressoObra(ind, o.k, estante, feitos);
        return (
          <Link key={o.k} to={`/curso/${e.s}`} className="obra">
            <Capa e={e} pequena frac={p.frac} />
            <div className="obra-info">
              <div className="obra-num">
                {o.nums.join(" / ")}
                {na && <span className="selo selo-estante">na estante</span>}
              </div>
              <h3>{o.t}</h3>
              <p className="mudo">{e.p.slice(0, 2).join(", ")}{e.p.length > 2 ? " e outros" : ""}</p>
              <div className="selos">
                {e.c.videos ? <span className="selo"><Icone nome="play" tam={12} cheio /> {e.c.videos} vídeos</span> : null}
                {e.sc && <span className="selo selo-sc">Scholar</span>}
                {e.f.includes("Problem Sets") && <span className="selo">exercícios</span>}
                {e.f.some((f) => f.startsWith("Exam")) && <span className="selo">provas</span>}
                <span className="selo selo-ed">{o.eds.length > 1 ? `${o.eds.length} edições` : rotuloEdicao(e)}</span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
});
