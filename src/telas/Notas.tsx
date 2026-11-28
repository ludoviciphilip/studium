import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { tempo } from "../dados/catalogo";
import { Icone } from "../componentes/Icone";

export interface ControleNotas { inserir(txt: string): void; focar(): void }

interface Props {
  valor: string;
  aoSalvar: (t: string) => void;
  dica?: string;
  /** se presente, aparece o botão de inserir o tempo atual do vídeo */
  tempoAtual?: () => number;
  aoClicarTempo?: (s: number) => void;
}

const RE_TEMPO = /\[(\d{1,2}:\d{2}(?::\d{2})?)\]/g;
const paraSeg = (t: string) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);

/** Caderno com salvamento automático. Tempos no formato [12:34] viram links no modo leitura. */
export const Notas = forwardRef<ControleNotas, Props>(function Notas({ valor, aoSalvar, dica, tempoAtual, aoClicarTempo }, ref) {
  const [texto, setTexto] = useState(valor);
  const [estado, setEstado] = useState<"salvo" | "pendente">("salvo");
  const [ler, setLer] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number>(undefined);
  const ultimo = useRef(valor);

  // valor externo mudou (outra aula, import de backup) e não há edição pendente
  useEffect(() => {
    if (estado === "salvo" && valor !== ultimo.current) {
      setTexto(valor);
      ultimo.current = valor;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  const mudar = (t: string) => {
    setTexto(t);
    setEstado("pendente");
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      ultimo.current = t;
      aoSalvar(t);
      setEstado("salvo");
    }, 600);
  };

  // salva ao sair da página
  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
      const t = area.current?.value;
      if (t !== undefined && t !== ultimo.current) aoSalvar(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inserir = (s: string) => {
    const el = area.current;
    if (!el) return mudar(texto + s);
    const a = el.selectionStart, b = el.selectionEnd;
    const novo = texto.slice(0, a) + s + texto.slice(b);
    mudar(novo);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = a + s.length;
    });
  };

  useImperativeHandle(ref, () => ({
    inserir: (s) => { setLer(false); requestAnimationFrame(() => inserir(s)); },
    focar: () => { setLer(false); requestAnimationFrame(() => area.current?.focus()); },
  }));

  const carimbo = () => tempoAtual && inserir(`[${tempo(tempoAtual())}] `);

  return (
    <div className="notas">
      <div className="notas-barra">
        <div className="segmentado">
          <button className={!ler ? "ativo" : ""} onClick={() => setLer(false)}>Escrever</button>
          <button className={ler ? "ativo" : ""} onClick={() => setLer(true)}>Ler</button>
        </div>
        {tempoAtual && !ler && (
          <button className="botao pequeno" onClick={carimbo} title="Inserir o tempo do vídeo (Alt+T)"><Icone nome="relogio" tam={14} /> tempo</button>
        )}
        <span className={"salvo " + estado}>{estado === "salvo" ? (texto ? "salvo" : "") : "salvando…"}</span>
      </div>
      {ler ? (
        <div className="notas-leitura">
          {texto ? texto.split("\n").map((linha, i) => <p key={i}>{comTempos(linha, aoClicarTempo)}</p>) : <p className="mudo">Nada escrito ainda.</p>}
        </div>
      ) : (
        <textarea
          ref={area}
          value={texto}
          placeholder={dica ?? "Escreva com suas palavras o que entendeu. Explicar é a melhor forma de fixar."}
          onChange={(e) => mudar(e.target.value)}
          onKeyDown={(e) => {
            if (e.altKey && e.key.toLowerCase() === "t") { e.preventDefault(); carimbo(); }
          }}
        />
      )}
    </div>
  );
});

function comTempos(linha: string, clicar?: (s: number) => void) {
  if (!clicar) return linha || "\u00a0";
  const partes: React.ReactNode[] = [];
  let ult = 0;
  for (const m of linha.matchAll(RE_TEMPO)) {
    partes.push(linha.slice(ult, m.index));
    const s = paraSeg(m[1]);
    partes.push(<button key={m.index} className="tempo" onClick={() => clicar(s)}>{m[1]}</button>);
    ult = m.index! + m[0].length;
  }
  partes.push(linha.slice(ult));
  return partes.length === 1 && !linha ? "\u00a0" : partes;
}
