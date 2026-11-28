import { useState } from "react";
import { ignorar, instalar, useAtualizacao } from "../desktop";
import { Icone } from "./Icone";

/** Cartão flutuante que aparece no app desktop quando há versão nova. */
export function AvisoAtualizacao() {
  const e = useAtualizacao();
  const [notas, setNotas] = useState(false);
  if (e.fase !== "disponivel" && e.fase !== "baixando") return null;
  const nova = e.nova;
  const pct = e.fase === "baixando" && e.total ? Math.round((e.baixado / e.total) * 100) : null;
  return (
    <div className="aviso-atualizacao" role="status">
      <div className="aviso-atualizacao-cab">
        <Icone nome="baixar" />
        <div>
          <b>Studium {nova.versao} disponível</b>
          <small>{e.fase === "baixando" ? (pct !== null ? `Baixando… ${pct}%` : "Baixando…") : "Seu progresso e anotações continuam guardados."}</small>
        </div>
      </div>
      {e.fase === "baixando" ? (
        <div className="barra"><div style={{ width: `${pct ?? 5}%` }} /></div>
      ) : (
        <>
          {nova.notas && (
            <>
              <button className="link pequeno" onClick={() => setNotas(!notas)}>{notas ? "esconder novidades" : "o que mudou?"}</button>
              {notas && <div className="aviso-atualizacao-notas">{nova.notas}</div>}
            </>
          )}
          <div className="acoes">
            <button className="botao primario pequeno" onClick={() => instalar(nova)}>
              {nova.pode_instalar ? "Atualizar e reiniciar" : "Baixar nova versão"}
            </button>
            <button className="botao fantasma pequeno" onClick={() => ignorar(nova)}>Agora não</button>
          </div>
        </>
      )}
    </div>
  );
}
