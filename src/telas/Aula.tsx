import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { definirLegendaPt, legendaPtLigada, tempo, useCurso, useDublados, type Indice } from "../dados/catalogo";
import { alternarFavorito, db, marcarFeito, salvarNota, salvarPosicao, somarTempo, tocarCurso, type Trecho } from "../dados/db";
import { useFavoritosEdicao, useProgressoEdicao } from "../dados/hooks";
import { YouTube, type ControleVideo } from "../componentes/YouTube";
import { Icone } from "../componentes/Icone";
import { Carregando, ComCatalogo, Erro } from "./comum";
import { Notas, type ControleNotas } from "./Notas";
import { rotuloCurto } from "./Curso";
import type { Item } from "../dados/tipos";

export function AulaTela() {
  return <ComCatalogo filho={(ind) => <AulaInner ind={ind} />} />;
}

const CORES = ["#e9c46a", "#c8553d", "#5c8a6b", "#3d6fc8"];

function AulaInner({ ind }: { ind: Indice }) {
  const { slug = "", item = "" } = useParams();
  const nav = useNavigate();
  const e = ind.edicao.get(slug);
  const { dado: curso, erro } = useCurso(e ? slug : undefined);
  const prog = useProgressoEdicao(slug);
  const favs = useFavoritosEdicao(slug);
  const nota = useLiveQuery(() => db.notas.get(`${slug}|${item}`), [slug, item]);
  const trechos = useLiveQuery(() => db.trechos.where("[s+k]").equals([slug, item]).toArray(), [slug, item], [] as Trecho[]);
  const video = useRef<ControleVideo>(null);
  const notas = useRef<ControleNotas>(null);
  const [aba, setAba] = useState<"notas" | "trechos" | "lista">("notas");
  const [novoTrecho, setNovoTrecho] = useState<{ t: number | null; texto: string; cor: string } | null>(null);
  const acumulado = useRef(0);
  const { dado: dublados } = useDublados();
  const [legendaPt, setLegendaPt] = useState(legendaPtLigada());
  const [ajudaAudio, setAjudaAudio] = useState(false);
  const [ytUrl, setYtUrl] = useState("");

  // localizar o item e vizinhos (dentro da mesma seção)
  let atual: Item | undefined;
  let lista: Item[] = [];
  let secTitulo = "";
  for (const s of curso?.secoes ?? []) {
    const i = s.itens.findIndex((x) => x.k === item);
    if (i >= 0) { atual = s.itens[i]; lista = s.itens; secTitulo = s.t; break; }
  }
  const idx = atual ? lista.indexOf(atual) : -1;
  const ant = idx > 0 ? lista[idx - 1] : undefined;
  const prox = idx >= 0 && idx < lista.length - 1 ? lista[idx + 1] : undefined;
  const p = prog.get(item);
  const feito = !!p?.feito;

  useEffect(() => {
    if (e && atual) tocarCurso(e.o, slug, item);
  }, [e, atual, slug, item]);

  // Tempo de leitura para itens sem vídeo: conta enquanto a aba estiver visível (máx. 2 h).
  useEffect(() => {
    if (!atual || atual.yt) return;
    let total = 0;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible" && total < 7200) { total += 30; somarTempo(slug, 30); }
    }, 30000);
    return () => clearInterval(t);
  }, [atual, slug]);

  // grava o resto do tempo assistido ao sair
  useEffect(() => () => {
    if (acumulado.current > 0) { somarTempo(slug, acumulado.current); acumulado.current = 0; }
  }, [slug, item]);

  useEffect(() => setAjudaAudio(false), [slug, item]);

  // atalhos
  useEffect(() => {
    const f = (ev: KeyboardEvent) => {
      const alvo = ev.target as HTMLElement;
      if (alvo.closest("textarea, input, select")) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const v = video.current;
      if (ev.key === "k" && v) { ev.preventDefault(); v.alternar(); }
      else if (ev.key === "j" && v) v.pular(-10);
      else if (ev.key === "l" && v) v.pular(10);
      else if (ev.key === "m") { ev.preventDefault(); abrirTrecho(); }
      else if (ev.key === "n") { ev.preventDefault(); setAba("notas"); notas.current?.focar(); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });

  if (!e) return <Erro msg="Curso não encontrado." />;
  if (erro) return <Erro msg={erro} />;
  if (!curso) return <Carregando texto="Abrindo a aula…" />;
  if (!atual) return <Erro msg="Esta aula não existe mais nesta edição." />;

  const aoTique = (pos: number, dur: number) => {
    acumulado.current += 1;
    if (acumulado.current >= 10) {
      somarTempo(slug, acumulado.current);
      acumulado.current = 0;
      salvarPosicao(slug, item, pos, dur);
    }
    if (dur > 60 && pos / dur >= 0.92 && !feito) marcarFeito(slug, item, true);
  };

  function abrirTrecho() {
    const t = video.current ? video.current.tempo() : null;
    setAba("trechos");
    setNovoTrecho({ t: t === null ? null : Math.max(0, t - 3), texto: "", cor: CORES[0] });
  }
  const salvarTrecho = async () => {
    if (!novoTrecho) return;
    await db.trechos.add({ s: slug, k: item, ti: `${e.n} · ${atual!.t}`, t: novoTrecho.t, texto: novoTrecho.texto.trim(), cor: novoTrecho.cor, em: Date.now() });
    setNovoTrecho(null);
  };

  const concluirESeguir = async () => {
    await marcarFeito(slug, item, true);
    if (prox) nav(`/curso/${slug}/aula/${prox.k}`);
  };
  const ir = (s: number) => video.current?.irPara(s);

  return (
    <div className="aula">
      <div className="aula-principal">
        <nav className="migalhas">
          <Link to={`/curso/${slug}`}><Icone nome="voltar" tam={14} /> {e.n} · {e.t}</Link>
          <span className="mudo">{atual.g ? `${atual.g} · ` : `${secTitulo} · `}{idx + 1} de {lista.length}</span>
        </nav>
        {atual.yt ? (
          <YouTube
            key={atual.yt}
            ref={video}
            id={atual.yt}
            inicio={!feito && p?.pos && p.dur && p.pos < p.dur - 30 ? p.pos : 0}
            legendaPt={legendaPt}
            aoTique={aoTique}
            aoTerminar={() => marcarFeito(slug, item, true)}
          />
        ) : (
          <div className="material">
            <Icone nome={atual.tipo} tam={48} />
            <p>Este item é um {atual.tipo === "pdf" ? "PDF" : "arquivo"} do OCW.</p>
            <a className="botao primario" href={atual.u} target="_blank" rel="noreferrer"><Icone nome="externo" /> Abrir material</a>
            <p className="mudo pequeno">Leia, volte aqui e anote o que entendeu. O tempo nesta página conta como estudo.</p>
          </div>
        )}
        {atual.yt && (
          <div className="idioma">
            <button className={"chip" + (legendaPt ? " ativo" : "")} aria-pressed={legendaPt} onClick={() => { definirLegendaPt(!legendaPt); setLegendaPt(!legendaPt); }}>
              Legendas em português{legendaPt ? " ✓" : ""}
            </button>
            {dublados?.has(atual.yt) && (
              <button className="chip" aria-expanded={ajudaAudio} onClick={() => { setYtUrl(`https://www.youtube.com/watch?v=${atual!.yt}&t=${Math.floor(video.current?.tempo() ?? 0)}s`); setAjudaAudio(!ajudaAudio); }}>
                Tem áudio em português
              </button>
            )}
            {ajudaAudio && dublados?.has(atual.yt) && (
              <p className="mudo pequeno">Para ouvir: na engrenagem do vídeo, escolha <b>Faixa de áudio</b> e depois <b>Português</b>. Em geral é dublagem automática do YouTube, e a qualidade varia; se ficar confusa, use o áudio original com legendas. <a href={ytUrl} target="_blank" rel="noreferrer">Abrir no YouTube</a></p>
            )}
          </div>
        )}
        <h1 className="aula-titulo">{rotuloCurto(atual)}</h1>
        <div className="acoes">
          <button className={"botao" + (feito ? " ok" : "")} onClick={() => marcarFeito(slug, item, !feito)}>
            <Icone nome="check" /> {feito ? "Concluída" : "Marcar como concluída"}
          </button>
          {prox && !feito && <button className="botao primario" onClick={concluirESeguir}>Concluir e seguir <Icone nome="avancar" /></button>}
          <button className={"botao fantasma" + (favs.has(item) ? " fav-on" : "")} onClick={() => alternarFavorito(slug, item, `${e.n} · ${atual!.t}`)}>
            <Icone nome="estrela" cheio={favs.has(item)} /> {favs.has(item) ? "Favorita" : "Favoritar"}
          </button>
          <button className="botao fantasma" onClick={abrirTrecho} title="Atalho: M"><Icone nome="marcador" /> Marcar trecho</button>
          <a className="botao fantasma" href={atual.u} target="_blank" rel="noreferrer"><Icone nome="externo" /> OCW</a>
        </div>
        {atual.ax && atual.ax.length > 0 && (
          <div className="anexos">
            <b>Material desta aula</b>
            {atual.ax.map((a) =>
              a.k && a.v ? (
                <Link key={a.u} to={`/curso/${slug}/aula/${a.k}`} className="anexo">
                  <Icone nome="play" tam={13} cheio /> {a.t}
                </Link>
              ) : (
                <a key={a.u} href={a.u} target="_blank" rel="noreferrer" className="anexo">
                  <Icone nome="pdf" tam={15} /> {a.sol && !/^solu/i.test(a.t) ? "Solução: " : ""}{a.t}
                </a>
              )
            )}
          </div>
        )}
        <div className="vizinhos">
          {ant ? <Link to={`/curso/${slug}/aula/${ant.k}`} className="vizinho"><Icone nome="voltar" /><span><small>Anterior</small>{rotuloCurto(ant)}</span></Link> : <span />}
          {prox ? <Link to={`/curso/${slug}/aula/${prox.k}`} className="vizinho dir"><span><small>Próxima</small>{rotuloCurto(prox)}</span><Icone nome="avancar" /></Link> : <span />}
        </div>
        {atual.yt && <p className="atalhos mudo">Atalhos: <kbd>K</kbd> pausa · <kbd>J</kbd>/<kbd>L</kbd> ±10 s · <kbd>M</kbd> marcar trecho · <kbd>N</kbd> anotar · <kbd>Alt</kbd>+<kbd>T</kbd> inserir tempo na nota</p>}
      </div>

      <aside className="aula-painel">
        <div className="abas">
          <button className={aba === "notas" ? "ativa" : ""} onClick={() => setAba("notas")}>Anotações</button>
          <button className={aba === "trechos" ? "ativa" : ""} onClick={() => setAba("trechos")}>Trechos {trechos.length ? `(${trechos.length})` : ""}</button>
          <button className={aba === "lista" ? "ativa" : ""} onClick={() => setAba("lista")}>Aulas</button>
        </div>
        {aba === "notas" && (
          <Notas
            key={`${slug}|${item}`}
            ref={notas}
            valor={nota?.texto ?? ""}
            aoSalvar={(t) => salvarNota(slug, item, `${e.n} · ${atual!.t}`, t)}
            tempoAtual={atual.yt ? () => video.current?.tempo() ?? 0 : undefined}
            aoClicarTempo={atual.yt ? ir : undefined}
          />
        )}
        {aba === "trechos" && (
          <div className="trechos">
            {novoTrecho ? (
              <div className="trecho-novo">
                <div className="trecho-cab">
                  {novoTrecho.t !== null ? <span className="tempo">{tempo(novoTrecho.t)}</span> : <span className="mudo">trecho do material</span>}
                  <div className="cores">
                    {CORES.map((c) => (
                      <button key={c} style={{ background: c }} className={novoTrecho.cor === c ? "on" : ""} onClick={() => setNovoTrecho({ ...novoTrecho, cor: c })} aria-label="cor" />
                    ))}
                  </div>
                </div>
                <textarea
                  autoFocus
                  value={novoTrecho.texto}
                  placeholder="O que é importante neste momento? (opcional) — cole uma citação, escreva a ideia…"
                  onChange={(ev) => setNovoTrecho({ ...novoTrecho, texto: ev.target.value })}
                  onKeyDown={(ev) => { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) salvarTrecho(); if (ev.key === "Escape") setNovoTrecho(null); }}
                />
                <div className="acoes">
                  <button className="botao primario pequeno" onClick={salvarTrecho}>Guardar trecho</button>
                  <button className="botao fantasma pequeno" onClick={() => setNovoTrecho(null)}>Cancelar</button>
                  <span className="mudo pequeno">Ctrl+Enter</span>
                </div>
              </div>
            ) : (
              <button className="botao largo" onClick={abrirTrecho}><Icone nome="marcador" /> Marcar trecho {atual.yt ? "neste momento" : ""}</button>
            )}
            {trechos.length === 0 && !novoTrecho && <p className="mudo pequeno">Trechos são marcadores no vídeo: um clique leva de volta ao momento exato. Ótimos para revisar antes da prova.</p>}
            {[...trechos].sort((a, b) => (a.t ?? 0) - (b.t ?? 0)).map((t) => (
              <div key={t.id} className="trecho" style={{ borderColor: t.cor }}>
                <div className="trecho-cab">
                  {t.t !== null ? <button className="tempo" onClick={() => ir(t.t!)}>{tempo(t.t)}</button> : <span />}
                  <button className="icone-botao" title="Apagar" onClick={() => db.trechos.delete(t.id!)}><Icone nome="x" tam={14} /></button>
                </div>
                {t.texto ? <p>{t.texto}</p> : <p className="mudo">(sem texto)</p>}
              </div>
            ))}
          </div>
        )}
        {aba === "lista" && (
          <ol className="itens compacta">
            {lista.map((i, n) => [
              i.g && i.g !== lista[n - 1]?.g ? <li key={`g-${n}`} className="grupo">{i.g}</li> : null,
              <li key={i.k} className={"item" + (prog.get(i.k)?.feito ? " feito" : "") + (i.k === item ? " atual" : "")}>
                <button className={"marcar" + (prog.get(i.k)?.feito ? " ok" : "")} onClick={() => marcarFeito(slug, i.k, !prog.get(i.k)?.feito)}>
                  {prog.get(i.k)?.feito && <Icone nome="check" tam={12} />}
                </button>
                <Link to={`/curso/${slug}/aula/${i.k}`} className="item-link"><span className="item-titulo">{rotuloCurto(i)}</span></Link>
              </li>,
            ])}
          </ol>
        )}
      </aside>
    </div>
  );
}
