import type { Edicao } from "../dados/tipos";

// Cor de lombada por departamento: estável e sem depender da imagem carregar.
const CORES = ["#c8553d", "#3d6fc8", "#5c8a6b", "#8a5c9e", "#b08a3e", "#3e8f9e", "#9e3e6a", "#6b6b3e", "#4a5a8a", "#a0603a"];
export function corDep(e?: Edicao) {
  const id = e?.dn?.[0] ?? e?.n?.split(".")[0] ?? "0";
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES[h % CORES.length];
}

export function Capa({ e, frac, pequena }: { e?: Edicao; frac?: number; pequena?: boolean }) {
  const cor = corDep(e);
  return (
    <div className={"capa" + (pequena ? " pequena" : "")} style={{ ["--lombada" as string]: cor }}>
      {e?.img ? <img src={e.img} alt={e.alt} loading="lazy" referrerPolicy="no-referrer" /> : <div className="capa-vazia" />}
      <div className="capa-rotulo">
        <span className="capa-num">{e?.n}</span>
      </div>
      {frac !== undefined && frac > 0 && (
        <div className="capa-prog">
          <div style={{ width: `${Math.round(frac * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
