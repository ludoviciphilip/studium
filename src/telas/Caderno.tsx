import { useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../dados/db";
import { normalizar, tempo } from "../dados/catalogo";
import { Icone } from "../componentes/Icone";
import { quando } from "./comum";

type Aba = "notas" | "trechos" | "favoritos";

const link = (s: string, k: string) => (k === "_" ? `/curso/${s}` : `/curso/${s}/aula/${k}`);

export function Caderno() {
  const [aba, setAba] = useState<Aba>("notas");
  const [q, setQ] = useState("");
  const notas = useLiveQuery(() => db.notas.orderBy("em").reverse().toArray(), [], []);
  const trechos = useLiveQuery(() => db.trechos.orderBy("em").reverse().toArray(), [], []);
  const favs = useLiveQuery(() => db.favoritos.orderBy("em").reverse().toArray(), [], []);
  const nq = normalizar(q);
  const bate = (...t: string[]) => !nq || normalizar(t.join(" ")).includes(nq);

  const exportarMd = () => {
    const porCurso = new Map<string, string[]>();
    for (const n of notas) {
      const l = porCurso.get(n.s) ?? [];
      l.push(`## ${n.ti}\n\n${n.texto}\n`);
      porCurso.set(n.s, l);
    }
    for (const t of trechos) {
      const l = porCurso.get(t.s) ?? [];
      l.push(`> ${t.t !== null ? `[${tempo(t.t)}] ` : ""}${t.texto || "(trecho)"} — *${t.ti}*\n`);
      porCurso.set(t.s, l);
    }
    const md = [`# Caderno — Studium\n_exportado em ${new Date().toLocaleString("pt-BR")}_\n`,
      ...[...porCurso].map(([s, l]) => `\n# ${s}\n\n${l.join("\n")}`)].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = `caderno-studium-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
  };

  return (
    <div className="pagina">
      <header className="cabecalho">
        <h1>Caderno</h1>
        <p className="mudo">Tudo o que você escreveu, marcou e favoritou, em um lugar só.</p>
      </header>
      <div className="busca">
        <Icone nome="explorar" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar nas anotações e trechos…" />
      </div>
      <div className="abas">
        <button className={aba === "notas" ? "ativa" : ""} onClick={() => setAba("notas")}>Anotações ({notas.length})</button>
        <button className={aba === "trechos" ? "ativa" : ""} onClick={() => setAba("trechos")}>Trechos ({trechos.length})</button>
        <button className={aba === "favoritos" ? "ativa" : ""} onClick={() => setAba("favoritos")}>Favoritas ({favs.length})</button>
        <button className="botao pequeno fantasma direita" onClick={exportarMd}><Icone nome="baixar" tam={14} /> Markdown</button>
      </div>

      {aba === "notas" && (
        <div className="cartoes">
          {notas.filter((n) => bate(n.ti, n.texto)).map((n) => (
            <Link key={n.id} to={link(n.s, n.k)} className="cartao nota-cartao">
              <small className="mudo">{n.ti} · {quando(n.em)}</small>
              <p>{n.texto.length > 400 ? n.texto.slice(0, 400) + "…" : n.texto}</p>
            </Link>
          ))}
          {!notas.length && <p className="mudo">Nenhuma anotação ainda. Elas aparecem aqui quando você escreve no painel de uma aula.</p>}
        </div>
      )}
      {aba === "trechos" && (
        <div className="cartoes">
          {trechos.filter((t) => bate(t.ti, t.texto)).map((t) => (
            <Link key={t.id} to={link(t.s, t.k)} className="cartao trecho" style={{ borderColor: t.cor }}>
              <small className="mudo">{t.ti}{t.t !== null ? ` · ${tempo(t.t)}` : ""}</small>
              <p>{t.texto || <span className="mudo">(sem texto)</span>}</p>
            </Link>
          ))}
          {!trechos.length && <p className="mudo">Use “Marcar trecho” (ou a tecla M) durante um vídeo.</p>}
        </div>
      )}
      {aba === "favoritos" && (
        <ul className="favoritos">
          {favs.filter((f) => bate(f.ti)).map((f) => (
            <li key={f.id}>
              <Icone nome="estrela" cheio tam={15} />
              <Link to={link(f.s, f.k)}>{f.ti}</Link>
              <span className="mudo pequeno">{quando(f.em)}</span>
            </li>
          ))}
          {!favs.length && <p className="mudo">Clique na estrela de uma aula para guardá-la aqui.</p>}
        </ul>
      )}
    </div>
  );
}
