import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buscar, edicaoPadrao, rotuloEdicao, useTrilhas, type Indice } from "../dados/catalogo";
import { colocarNaEstante, db } from "../dados/db";
import { progressoObra, progressoTrilha, trilhaPropria, useEstanteMapa, useFeitos, useTrilhasSeguidas } from "../dados/hooks";
import { Capa } from "../componentes/Capa";
import { Anel, Barra } from "../componentes/Progresso";
import { Icone } from "../componentes/Icone";
import { Carregando, ComCatalogo, Erro } from "./comum";
import type { Trilha } from "../dados/tipos";

export function TrilhasTela() {
  return <ComCatalogo filho={(ind) => <TrilhasInner ind={ind} />} />;
}

function TrilhasInner({ ind }: { ind: Indice }) {
  const { dado: curadas } = useTrilhas();
  const seguidas = useTrilhasSeguidas();
  const estante = useEstanteMapa();
  const feitos = useFeitos();
  const nav = useNavigate();
  const proprias = seguidas.map(trilhaPropria).filter((t): t is Trilha => !!t);
  const ids = new Set(seguidas.map((s) => s.id));

  const nova = async () => {
    const titulo = prompt("Nome da trilha:", "Minha trilha");
    if (!titulo) return;
    const id = `minha-${Date.now().toString(36)}`;
    await db.trilhas.put({ id, seguida: Date.now(), propria: { titulo, cor: "#3e8f9e", obras: [] } });
    nav(`/trilha/${id}`);
  };

  const cartao = (t: Trilha) => {
    const p = progressoTrilha(ind, t, estante, feitos);
    const nCursos = t.blocos.reduce((a, b) => a + b.passos.length, 0);
    return (
      <Link key={t.id} to={`/trilha/${t.id}`} className="cartao trilha-grande" style={{ ["--cor" as string]: t.cor }}>
        <div className="trilha-grande-topo">
          <Anel frac={p.frac} tam={64} cor={t.cor} />
          {ids.has(t.id) && <span className="selo selo-estante">seguindo</span>}
        </div>
        <h3>{t.titulo}</h3>
        {t.subtitulo && <p className="mudo">{t.subtitulo}</p>}
        <p className="pequeno">{nCursos} cursos{t.blocos.length > 1 ? ` em ${t.blocos.length} etapas` : ""}</p>
      </Link>
    );
  };

  return (
    <div className="pagina">
      <header className="cabecalho">
        <h1>Trilhas</h1>
        <p className="mudo">Um curso inteiro, em ordem. Cada passo é uma disciplina; o progresso vem das aulas que você conclui.</p>
      </header>
      {!curadas ? <Carregando /> : <div className="grade-trilhas grande">{curadas.map(cartao)}</div>}
      <div className="secao-titulo">
        <h2>Minhas trilhas</h2>
        <button className="botao pequeno" onClick={nova}><Icone nome="mais" tam={14} /> Nova trilha</button>
      </div>
      {proprias.length ? <div className="grade-trilhas grande">{proprias.map(cartao)}</div> : (
        <p className="mudo">Monte uma sequência sua — por exemplo, “Matemática para economia”. Também dá para adicionar cursos pelo botão <b>Trilha</b> na página de cada curso.</p>
      )}
    </div>
  );
}

export function TrilhaTela() {
  return <ComCatalogo filho={(ind) => <TrilhaInner ind={ind} />} />;
}

function TrilhaInner({ ind }: { ind: Indice }) {
  const { id = "" } = useParams();
  const { dado: curadas } = useTrilhas();
  const seguidas = useTrilhasSeguidas();
  const estante = useEstanteMapa();
  const feitos = useFeitos();
  const nav = useNavigate();
  const [busca, setBusca] = useState("");
  const minha = seguidas.find((s) => s.id === id);
  const tr: Trilha | undefined = (minha && trilhaPropria(minha)) ?? curadas?.find((c) => c.id === id);
  if (!curadas && !minha) return <Carregando />;
  if (!tr) return <Erro msg="Trilha não encontrada." />;

  const p = progressoTrilha(ind, tr, estante, feitos);
  const seguir = async () => {
    await db.trilhas.put({ id: tr.id, seguida: Date.now() });
    // coloca o primeiro curso não concluído como "estudando" e os outros como "quero"
    let primeiro = true;
    for (const passo of tr.blocos.flatMap((b) => b.passos)) {
      if (passo.opcional || estante.has(passo.obra)) continue;
      const o = ind.obra.get(passo.obra);
      if (!o) continue;
      await colocarNaEstante(passo.obra, edicaoPadrao(ind, o), primeiro ? "estudando" : "quero");
      primeiro = false;
    }
  };
  const deixar = async () => {
    if (tr.propria && !confirm("Apagar esta trilha? (o progresso dos cursos fica guardado)")) return;
    await db.trilhas.delete(tr.id);
    if (tr.propria) nav("/trilhas");
  };
  const alterarObras = async (f: (l: string[]) => string[]) => {
    if (!minha?.propria) return;
    await db.trilhas.update(minha.id, { propria: { ...minha.propria, obras: f(minha.propria.obras) } });
  };
  const sugestoes = tr.propria && busca.trim().length > 1 ? buscar(ind, busca, {}, 8) : [];

  let contador = 0;
  return (
    <div className="pagina trilha" style={{ ["--cor" as string]: tr.cor }}>
      <header className="trilha-topo">
        <Anel frac={p.frac} tam={96} cor={tr.cor} />
        <div>
          <Link to="/trilhas" className="link pequeno"><Icone nome="voltar" tam={12} /> Trilhas</Link>
          <h1>{tr.titulo}</h1>
          {tr.subtitulo && <p className="mudo">{tr.subtitulo}</p>}
          {tr.descricao && <p className="lead">{tr.descricao}</p>}
          <p className="pequeno">{p.concluidos} de {p.total} cursos obrigatórios concluídos</p>
          <div className="acoes">
            {!tr.propria && !minha && <button className="botao primario" onClick={seguir}><Icone nome="mais" /> Seguir esta trilha</button>}
            {(minha || tr.propria) && <button className="botao fantasma" onClick={deixar}>{tr.propria ? "Apagar trilha" : "Deixar de seguir"}</button>}
            {p.proximo && (
              <Link className="botao primario" to={`/curso/${progressoObra(ind, p.proximo, estante, feitos).slug}`}>
                <Icone nome="play" cheio /> Próximo: {ind.obra.get(p.proximo)?.nums[0]}
              </Link>
            )}
          </div>
        </div>
      </header>

      {tr.propria && (
        <div className="busca pequena">
          <Icone nome="mais" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Adicionar curso à trilha: número ou título…" />
          {sugestoes.length > 0 && (
            <div className="sugestoes">
              {sugestoes.map((o) => (
                <button key={o.k} onClick={() => { alterarObras((l) => (l.includes(o.k) ? l : [...l, o.k])); setBusca(""); }}>
                  <b>{o.nums[0]}</b> {o.t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {tr.preparo && (
        <section className="bloco">
          <h2>{tr.preparo.titulo}</h2>
          {tr.preparo.texto && <p className="mudo preparo-texto">{tr.preparo.texto}</p>}
          <ol className="passos">
            {tr.preparo.itens.map((it) => (
              <li key={it.url} className={`passo externo ${it.opcional ? "opcional" : ""}`}>
                <div className="passo-marca">{it.opcional ? "·" : 0}</div>
                <a href={it.url} target="_blank" rel="noreferrer" className="passo-corpo">
                  <div>
                    <div className="obra-num">{it.fonte} {it.opcional && <span className="selo">opcional</span>}</div>
                    <h3>{it.titulo}</h3>
                    {it.nota && <p className="mudo">{it.nota}</p>}
                  </div>
                  <Icone nome="externo" tam={16} />
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      {tr.blocos.map((b, bi) => (
        <section key={bi} className="bloco">
          <h2>{b.titulo}</h2>
          <ol className="passos">
            {b.passos.map((passo, pi) => {
              const o = ind.obra.get(passo.obra);
              if (!o) return null;
              const pr = progressoObra(ind, passo.obra, estante, feitos);
              const e = ind.edicao.get(pr.slug!)!;
              const na = estante.get(passo.obra);
              if (!passo.opcional) contador++;
              const estado = pr.frac >= 0.999 ? "feito" : pr.frac > 0 || na?.status === "estudando" ? "andamento" : "";
              return (
                <li key={passo.obra + pi} className={`passo ${estado} ${passo.opcional ? "opcional" : ""}`}>
                  <div className="passo-marca">{estado === "feito" ? <Icone nome="check" tam={16} /> : passo.opcional ? "·" : contador}</div>
                  <Link to={`/curso/${pr.slug}`} className="passo-corpo">
                    <Capa e={e} pequena />
                    <div>
                      <div className="obra-num">{o.nums.join(" / ")} {passo.opcional && <span className="selo">eletiva</span>} {e.sc && <span className="selo selo-sc">Scholar</span>}</div>
                      <h3>{o.t}</h3>
                      {passo.nota && <p className="mudo">{passo.nota}</p>}
                      <div className="passo-prog">
                        <Barra frac={pr.frac} cor={tr.cor} />
                        <span className="pequeno mudo">{pr.total ? `${pr.feitos}/${pr.total}` : "—"} · {rotuloEdicao(e)}{o.eds.length > 1 ? ` (${o.eds.length} edições)` : ""}</span>
                      </div>
                    </div>
                  </Link>
                  {tr.propria && (
                    <div className="passo-ord">
                      <button className="icone-botao" disabled={pi === 0} onClick={() => alterarObras((l) => { const c = [...l]; [c[pi - 1], c[pi]] = [c[pi], c[pi - 1]]; return c; })}>↑</button>
                      <button className="icone-botao" disabled={pi === b.passos.length - 1} onClick={() => alterarObras((l) => { const c = [...l]; [c[pi + 1], c[pi]] = [c[pi], c[pi + 1]]; return c; })}>↓</button>
                      <button className="icone-botao" onClick={() => alterarObras((l) => l.filter((x) => x !== passo.obra))}><Icone nome="x" tam={14} /></button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
