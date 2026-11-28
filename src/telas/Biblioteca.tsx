import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db, hoje, type NaEstante } from "../dados/db";
import { carregarCurso, duracaoHumana, tempo, useTrilhas, type Indice } from "../dados/catalogo";
import { progressoObra, progressoTrilha, trilhaPropria, useEstante, useEstatisticas, useFeitos, useTrilhasSeguidas } from "../dados/hooks";
import { Capa } from "../componentes/Capa";
import { Anel, Barra } from "../componentes/Progresso";
import { Icone } from "../componentes/Icone";
import { ComCatalogo, quando, saudacao } from "./comum";
import type { Trilha } from "../dados/tipos";

const STATUS: { id: NaEstante["status"]; t: string }[] = [
  { id: "estudando", t: "Estudando agora" },
  { id: "quero", t: "Quero estudar" },
  { id: "pausado", t: "Pausados" },
  { id: "concluido", t: "Concluídos" },
];

export function Biblioteca() {
  return <ComCatalogo filho={(ind) => <BibliotecaInner ind={ind} />} />;
}

function BibliotecaInner({ ind }: { ind: Indice }) {
  const estante = useEstante();
  const mapa = new Map(estante.map((e) => [e.o, e]));
  const feitos = useFeitos();
  const est = useEstatisticas();
  const seguidas = useTrilhasSeguidas();
  const { dado: curadas } = useTrilhas();

  const ultimo = [...estante].filter((e) => e.ultimo && e.status !== "concluido").sort((a, b) => (b.ultimo ?? 0) - (a.ultimo ?? 0))[0];

  const trilhas: Trilha[] = seguidas
    .map((s) => trilhaPropria(s) ?? curadas?.find((c) => c.id === s.id))
    .filter((t): t is Trilha => !!t);

  if (!estante.length && !seguidas.length) return <Boasvindas />;

  return (
    <div className="pagina">
      <header className="cabecalho">
        <h1>{saudacao()}.</h1>
        <p className="mudo">{frase(est?.sequencia ?? 0)}</p>
      </header>

      {ultimo && <Continuar ind={ind} na={ultimo} />}

      {est && (
        <section className="stats">
          <div className="stat"><Icone nome="fogo" /><b>{est.sequencia}</b><span>{est.sequencia === 1 ? "dia seguido" : "dias seguidos"}</span></div>
          <div className="stat"><Icone nome="relogio" /><b>{duracaoHumana(est.segSemana)}</b><span>nos últimos 7 dias</span></div>
          <div className="stat"><Icone nome="check" /><b>{est.aulasSemana}</b><span>aulas na semana · {est.aulasTotal} no total</span></div>
          <Calendario porDia={est.porDia} />
        </section>
      )}

      {trilhas.length > 0 && (
        <section>
          <div className="secao-titulo"><h2>Minhas trilhas</h2><Link to="/trilhas" className="link">ver todas</Link></div>
          <div className="grade-trilhas">
            {trilhas.map((t) => {
              const p = progressoTrilha(ind, t, mapa, feitos);
              const prox = p.proximo ? ind.obra.get(p.proximo) : undefined;
              return (
                <Link key={t.id} to={`/trilha/${t.id}`} className="cartao trilha-cartao" style={{ ["--cor" as string]: t.cor }}>
                  <Anel frac={p.frac} tam={56} cor={t.cor} />
                  <div>
                    <h3>{t.titulo}</h3>
                    <p className="mudo">{p.concluidos} de {p.total} cursos</p>
                    {prox && <p className="proximo">Próximo: <b>{prox.nums[0]}</b> {prox.t}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {STATUS.map(({ id, t }) => {
        const lista = estante.filter((e) => e.status === id).sort((a, b) => (b.ultimo ?? b.adicionado) - (a.ultimo ?? a.adicionado));
        if (!lista.length) return null;
        return (
          <section key={id}>
            <div className="secao-titulo"><h2>{t}</h2><span className="mudo">{lista.length}</span></div>
            <div className="prateleira">
              {lista.map((na) => {
                const e = ind.edicao.get(na.s);
                const p = progressoObra(ind, na.o, mapa, feitos);
                return (
                  <Link key={na.o} to={`/curso/${na.s}`} className="livro">
                    <Capa e={e} frac={p.frac} />
                    <div className="livro-info">
                      <b>{e?.t ?? na.s}</b>
                      <span className="mudo">{p.total ? `${p.feitos}/${p.total} · ${Math.round(p.frac * 100)}%` : "sem aulas listadas"}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function frase(seq: number) {
  if (seq >= 7) return `Uma semana inteira sem parar. Isso é hábito, não sorte.`;
  if (seq >= 2) return `${seq} dias seguidos. Não quebre a corrente.`;
  if (seq === 1) return "Bom começo. Volte amanhã e a sequência cresce.";
  return "Uma aula hoje já conta.";
}

function Continuar({ ind, na }: { ind: Indice; na: NaEstante }) {
  const e = ind.edicao.get(na.s);
  const prog = useLiveQuery(() => (na.ultimoItem ? db.progresso.get(`${na.s}|${na.ultimoItem}`) : undefined), [na.s, na.ultimoItem]);
  const nota = useLiveQuery(() => (na.ultimoItem ? db.notas.get(`${na.s}|${na.ultimoItem}`) : undefined), [na.s, na.ultimoItem]);
  const titulo = useLiveQuery(async () => {
    if (!na.ultimoItem) return undefined;
    const c = await carregarCurso(na.s);
    for (const s of c.secoes) for (const i of s.itens) if (i.k === na.ultimoItem) return { t: i.t, yt: i.yt };
    return undefined;
  }, [na.s, na.ultimoItem]);
  if (!e) return null;
  const destino = na.ultimoItem ? `/curso/${na.s}/aula/${na.ultimoItem}` : `/curso/${na.s}`;
  return (
    <Link to={destino} className="continuar">
      <div className="continuar-img">
        {titulo?.yt ? <img src={`https://i.ytimg.com/vi/${titulo.yt}/hqdefault.jpg`} alt="" /> : <Capa e={e} />}
        <span className="continuar-play"><Icone nome="play" cheio tam={22} /></span>
      </div>
      <div className="continuar-txt">
        <small>Continuar de onde parou · {quando(na.ultimo!)}</small>
        <h2>{titulo?.t ?? e.t}</h2>
        <p className="mudo">{e.n} · {e.t}</p>
        {prog?.pos && prog.dur ? (
          <div className="continuar-pos">
            <Barra frac={prog.pos / prog.dur} />
            <span>{tempo(prog.pos)} de {tempo(prog.dur)}</span>
          </div>
        ) : null}
        {nota && <p className="continuar-nota">“{nota.texto.slice(0, 140)}{nota.texto.length > 140 ? "…" : ""}”</p>}
      </div>
    </Link>
  );
}

function Calendario({ porDia }: { porDia: Map<string, number> }) {
  const semanas = 18;
  const fim = new Date();
  const ini = new Date();
  ini.setDate(fim.getDate() - (semanas * 7 - 1) - fim.getDay());
  const cel = [];
  for (let d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) {
    const k = hoje(d);
    const seg = porDia.get(k) ?? 0;
    const n = seg === 0 ? 0 : seg < 900 ? 1 : seg < 2700 ? 2 : seg < 5400 ? 3 : 4;
    cel.push(<i key={k} data-n={n} data-hoje={k === hoje() ? "" : undefined} title={`${d.toLocaleDateString("pt-BR")}: ${seg ? duracaoHumana(seg) : "—"}`} />);
  }
  const dias = [...porDia.values()].filter((v) => v > 0).length;
  return (
    <div className="calendario-caixa">
      <small><span>Últimas {semanas} semanas</span><span>{dias} {dias === 1 ? "dia" : "dias"} de estudo no total</span></small>
      <div className="calendario" aria-label="Dias de estudo">{cel}</div>
    </div>
  );
}

function Boasvindas() {
  const { dado: curadas } = useTrilhas();
  return (
    <div className="pagina boasvindas">
      <h1>Sua estante está vazia — por enquanto.</h1>
      <p className="lead">
        O MIT publica de graça o material de mais de 2.500 disciplinas. Aqui você escolhe as que está estudando,
        acompanha o progresso aula a aula, guarda anotações e trechos importantes. Tudo fica salvo só neste aparelho.
      </p>
      <div className="acoes">
        <Link to="/explorar" className="botao primario"><Icone nome="explorar" /> Procurar um curso</Link>
        <Link to="/trilhas" className="botao"><Icone nome="trilha" /> Seguir uma trilha completa</Link>
      </div>
      {curadas && (
        <div className="grade-trilhas">
          {curadas.map((t) => (
            <Link key={t.id} to={`/trilha/${t.id}`} className="cartao trilha-cartao" style={{ ["--cor" as string]: t.cor }}>
              <div className="trilha-bola" />
              <div>
                <h3>{t.titulo}</h3>
                <p className="mudo">{t.subtitulo}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
