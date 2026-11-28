import { Link } from "react-router-dom";
import { useCatalogo, type Indice } from "../dados/catalogo";

export function Carregando({ texto = "Abrindo a estante…" }: { texto?: string }) {
  return (
    <div className="carregando">
      <div className="livros-anim"><i /><i /><i /></div>
      <p>{texto}</p>
    </div>
  );
}

export function Erro({ msg }: { msg: string }) {
  return (
    <div className="vazio">
      <h2>Não deu para carregar</h2>
      <p>{msg}</p>
      <p className="mudo">Se estiver offline, abra uma vez com internet para o app guardar o catálogo.</p>
      <Link to="/" className="botao">Voltar à estante</Link>
    </div>
  );
}

/** Renderiza `filho` quando o catálogo estiver pronto. */
export function ComCatalogo({ filho }: { filho: (ind: Indice) => React.ReactNode }) {
  const { dado, erro } = useCatalogo();
  if (erro) return <Erro msg={erro} />;
  if (!dado) return <Carregando />;
  return <>{filho(dado)}</>;
}

export function saudacao() {
  const h = new Date().getHours();
  return h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export function quando(ts: number) {
  const d = (Date.now() - ts) / 864e5;
  if (d < 1 / 24) return "agora há pouco";
  if (d < 1) return `há ${Math.round(d * 24)} h`;
  if (d < 2) return "ontem";
  if (d < 30) return `há ${Math.round(d)} dias`;
  return new Date(ts).toLocaleDateString("pt-BR");
}
