import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { itensDoProgresso, maisRecente, rotuloEdicao, useCurso, type Indice } from "../dados/catalogo";
import { alternarFavorito, colocarNaEstante, db, marcarFeito, salvarNota, type NaEstante } from "../dados/db";
import { useFavoritosEdicao, useNotasEdicao, useProgressoEdicao, useTrechosEdicao, useTrilhasSeguidas } from "../dados/hooks";
import { Capa, corDep } from "../componentes/Capa";
import { Barra } from "../componentes/Progresso";
import { Icone } from "../componentes/Icone";
import { Carregando, ComCatalogo, Erro } from "./comum";
import { Notas } from "./Notas";
import type { Edicao, Item, Secao } from "../dados/tipos";

export function CursoTela() {
  return <ComCatalogo filho={(ind) => <CursoInner ind={ind} />} />;
}

const STATUS: { id: NaEstante["status"]; t: string }[] = [
  { id: "estudando", t: "Estudando" },
  { id: "quero", t: "Quero estudar" },
  { id: "pausado", t: "Pausado" },
  { id: "concluido", t: "Concluído" },
];

function CursoInner({ ind }: { ind: Indice }) {
  const { slug = "" } = useParams();
  const nav = useNavigate();
  const e = ind.edicao.get(slug);
  const { dado: curso, erro } = useCurso(e ? slug : undefined);
  const na = useLiveQuery(() => (e ? db.estante.get(e.o) : undefined), [e?.o]);
  const prog = useProgressoEdicao(slug);
  const favs = useFavoritosEdicao(slug);
  const notas = useNotasEdicao(slug);
  const trechos = useTrechosEdicao(slug);
  const [aba, setAba] = useState<"itens" | "sobre" | "notas">("itens");

  if (!e) return <Erro msg={`Não encontrei a edição “${slug}” no catálogo.`} />;
  const obra = ind.obra.get(e.o)!;
  const outras = obra.eds.map((s) => ind.edicao.get(s)!).filter(Boolean);
  const recente = maisRecente(ind, obra);
  const volume = (x: typeof e) => Object.values(x.c).reduce((a, b) => a + b, 0);

  const trocarEdicao = async (s: string) => {
    if (na) await db.estante.update(e.o, { s });
    nav(`/curso/${s}`, { replace: true });
  };

  const principais = curso ? itensDoProgresso(curso) : [];
  const feitos = principais.filter((i) => prog.get(i.k)?.feito).length;
  const proxima = principais.find((i) => !prog.get(i.k)?.feito);
  const seguindoOutra = na && na.s !== slug;

  return (
    <div className="pagina curso" style={{ ["--lombada" as string]: corDep(e) }}>
      <header className="curso-topo">
        <Capa e={e} />
        <div className="curso-cab">
          <div className="obra-num">{[e.n, ...e.x].join(" · ")} {e.sc && <span className="selo selo-sc">OCW Scholar</span>}</div>
          <h1>{e.t}</h1>
          <p className="mudo">{e.p.join(", ")}{e.dep.length ? ` · ${e.dep.join(", ")}` : ""}</p>

          {outras.length > 1 && (
            <label className="edicao">
              <span>Edição</span>
              <select value={slug} onChange={(ev) => trocarEdicao(ev.target.value)}>
                {outras.map((o, i) => (
                  <option key={o.s} value={o.s}>
                    {rotuloEdicao(o) || o.s} · {o.c.videos ? `${o.c.videos} vídeos, ` : ""}{volume(o)} itens{i === 0 ? " · mais completa" : ""}{o.s === recente ? " · mais recente" : ""}{o.t !== e.t ? ` · ${o.t}` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {outras.length === 1 && <p className="mudo pequeno">Edição: {rotuloEdicao(e)}</p>}
          {seguindoOutra && (
            <p className="aviso">
              Na sua estante você segue outra edição ({rotuloEdicao(ind.edicao.get(na.s)!)}).{" "}
              <button className="link" onClick={() => db.estante.update(e.o, { s: slug })}>Seguir esta</button> ·{" "}
              <Link className="link" to={`/curso/${na.s}`}>ir para a minha</Link>
            </p>
          )}

          <div className="acoes">
            {!na ? (
              <>
                <button className="botao primario" onClick={() => colocarNaEstante(e.o, slug, "estudando")}><Icone nome="mais" /> Estou estudando</button>
                <button className="botao" onClick={() => colocarNaEstante(e.o, slug, "quero")}>Quero estudar</button>
              </>
            ) : (
              <select className="botao" value={na.status} onChange={(ev) => db.estante.update(e.o, { status: ev.target.value as NaEstante["status"] })}>
                {STATUS.map((s) => <option key={s.id} value={s.id}>{s.t}</option>)}
              </select>
            )}
            {proxima && (
              <Link className="botao primario" to={`/curso/${slug}/aula/${proxima.k}`}>
                <Icone nome="play" cheio /> {feitos ? "Continuar" : "Começar"}: {rotuloCurto(proxima)}
              </Link>
            )}
            <AdicionarATrilha obra={e.o} />
            <a className="botao fantasma" href={curso?.u ?? `https://ocw.mit.edu/courses/${slug}/`} target="_blank" rel="noreferrer"><Icone nome="externo" /> OCW</a>
            {na && <button className="botao fantasma perigo" title="Tirar da estante (o progresso fica guardado)" onClick={() => db.estante.delete(e.o)}><Icone nome="lixo" /></button>}
          </div>

          {principais.length > 0 && (
            <div className="curso-prog">
              <Barra frac={na?.status === "concluido" ? 1 : feitos / principais.length} />
              <span>{feitos} de {principais.length} {curso?.secoes.some((s) => s.id === "aulas") ? "aulas" : "itens"}</span>
            </div>
          )}
        </div>
      </header>

      <div className="abas">
        <button className={aba === "itens" ? "ativa" : ""} onClick={() => setAba("itens")}>Conteúdo</button>
        <button className={aba === "notas" ? "ativa" : ""} onClick={() => setAba("notas")}>Anotações do curso {notas.has("_") ? "•" : ""}</button>
        <button className={aba === "sobre" ? "ativa" : ""} onClick={() => setAba("sobre")}>Sobre</button>
      </div>

      {erro && <Erro msg={erro} />}
      {!curso && !erro && <Carregando texto="Abrindo o curso…" />}
      {curso && aba === "itens" && (
        <>
          {!curso.secoes.length && (
            <div className="vazio">
              <p>O OCW não lista materiais separados para esta edição.</p>
              <a className="botao" href={curso.u} target="_blank" rel="noreferrer">Abrir no OCW</a>
            </div>
          )}
          {curso.secoes.map((sec) => (
            <SecaoLista key={sec.id} sec={sec} slug={slug} prog={prog} favs={favs} notas={notas} trechos={trechos} e={e} />
          ))}
        </>
      )}
      {curso && aba === "sobre" && (
        <div className="sobre">
          {curso.d.split("\n").filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
          {e.tp.length > 0 && <div className="selos">{e.tp.map((t) => <span key={t} className="selo">{t}</span>)}</div>}
          {curso.pag && curso.pag.length > 0 && (
            <>
              <h3 className="sobre-sub">Páginas do curso no OCW</h3>
              <div className="anexos">
                {curso.pag.map((p) => <a key={p.u} className="anexo" href={p.u} target="_blank" rel="noreferrer"><Icone nome="externo" tam={13} /> {p.t}</a>)}
              </div>
            </>
          )}
          <p className="mudo pequeno">Material de {e.p.join(", ")} publicado pelo MIT OpenCourseWare sob licença Creative Commons BY-NC-SA.</p>
        </div>
      )}
      {curso && aba === "notas" && (
        <Notas
          valor={notas.get("_")?.texto ?? ""}
          aoSalvar={(t) => salvarNota(slug, "_", `Curso: ${e.t}`, t)}
          dica="Um caderno para o curso inteiro: plano de estudo, dúvidas abertas, resumo final."
        />
      )}
    </div>
  );
}

export function rotuloCurto(i: Item) {
  const t = i.t.replace(/^(lecture|lec|session)\s*\d+[a-z]?\s*[:.-]\s*/i, "");
  return i.n ? `${i.n}. ${t}` : t;
}

function SecaoLista({ sec, slug, prog, favs, notas, trechos, e }: {
  sec: Secao; slug: string; e: Edicao;
  prog: ReturnType<typeof useProgressoEdicao>; favs: Set<string>; notas: Map<string, unknown>; trechos: Map<string, number>;
}) {
  const [aberta, setAberta] = useState(sec.id === "aulas" || sec.itens.length <= 12);
  const feitos = sec.itens.filter((i) => prog.get(i.k)?.feito).length;
  return (
    <section className="secao">
      <button className="secao-cab" onClick={() => setAberta(!aberta)} aria-expanded={aberta}>
        <Icone nome={aberta ? "voltar" : "avancar"} className={aberta ? "girado" : ""} />
        <h2>{sec.t}</h2>
        <span className="mudo">{feitos}/{sec.itens.length}</span>
        <Barra frac={feitos / sec.itens.length} fina />
      </button>
      {aberta && (
        <ol className="itens">
          {sec.itens.map((i, idx) => {
            const p = prog.get(i.k);
            const cabecalho = i.g && i.g !== sec.itens[idx - 1]?.g ? <li key={`g-${idx}`} className="grupo">{i.g}</li> : null;
            const feito = !!p?.feito;
            const parcial = !feito && p?.pos && p.dur ? p.pos / p.dur : 0;
            return [cabecalho,
              <li key={i.k} className={"item" + (feito ? " feito" : "")}>
                <button
                  className={"marcar" + (feito ? " ok" : "")}
                  title={feito ? "Desmarcar" : "Marcar como feito"}
                  onClick={() => marcarFeito(slug, i.k, !feito)}
                >
                  {feito && <Icone nome="check" tam={14} />}
                </button>
                <Link to={`/curso/${slug}/aula/${i.k}`} className="item-link">
                  <Icone nome={i.tipo === "video" ? "play" : i.tipo} tam={15} cheio={i.tipo === "video"} className="item-tipo" />
                  <span className="item-titulo">{rotuloCurto(i)}</span>
                  {parcial > 0.02 && <span className="item-parcial"><i style={{ width: `${parcial * 100}%` }} /></span>}
                  {notas.has(i.k) && <Icone nome="nota" tam={14} className="item-ic" />}
                  {trechos.get(i.k) ? <span className="item-ic" title="trechos"><Icone nome="marcador" tam={14} />{trechos.get(i.k)}</span> : null}
                  {i.ax?.length ? <span className="item-ic mudo">+{i.ax.length}</span> : null}
                </Link>
                <button className={"fav" + (favs.has(i.k) ? " on" : "")} title="Favoritar" onClick={() => alternarFavorito(slug, i.k, `${e.n} · ${i.t}`)}>
                  <Icone nome="estrela" tam={16} cheio={favs.has(i.k)} />
                </button>
              </li>,
            ];
          })}
        </ol>
      )}
    </section>
  );
}

function AdicionarATrilha({ obra }: { obra: string }) {
  const seguidas = useTrilhasSeguidas().filter((t) => t.propria);
  const [aberto, setAberto] = useState(false);
  const nav = useNavigate();
  const incluir = async (id: string) => {
    const t = await db.trilhas.get(id);
    if (t?.propria && !t.propria.obras.includes(obra)) {
      await db.trilhas.update(id, { propria: { ...t.propria, obras: [...t.propria.obras, obra] } });
    }
    setAberto(false);
  };
  const nova = async () => {
    const titulo = prompt("Nome da nova trilha:", "Minha trilha");
    if (!titulo) return;
    const id = `minha-${Date.now().toString(36)}`;
    await db.trilhas.put({ id, seguida: Date.now(), propria: { titulo, cor: "#3e8f9e", obras: [obra] } });
    nav(`/trilha/${id}`);
  };
  return (
    <div className="menu-wrap">
      <button className="botao fantasma" onClick={() => setAberto(!aberto)}><Icone nome="trilha" /> Trilha</button>
      {aberto && (
        <div className="menu" onMouseLeave={() => setAberto(false)}>
          {seguidas.map((t) => (
            <button key={t.id} onClick={() => incluir(t.id)} disabled={t.propria!.obras.includes(obra)}>
              {t.propria!.titulo} {t.propria!.obras.includes(obra) ? "✓" : ""}
            </button>
          ))}
          <button onClick={nova}><Icone nome="mais" tam={14} /> Nova trilha com este curso</button>
        </div>
      )}
    </div>
  );
}
