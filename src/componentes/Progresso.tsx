export function Barra({ frac, cor, fina }: { frac: number; cor?: string; fina?: boolean }) {
  const p = Math.round(Math.max(0, Math.min(1, frac)) * 100);
  return (
    <div className={"barra" + (fina ? " fina" : "")} role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${p}%`, background: cor }} />
    </div>
  );
}

export function Anel({ frac, tam = 44, cor, children }: { frac: number; tam?: number; cor?: string; children?: React.ReactNode }) {
  const r = tam / 2 - 4;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, frac));
  return (
    <div className="anel" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam}>
        <circle cx={tam / 2} cy={tam / 2} r={r} className="anel-fundo" strokeWidth={4} fill="none" />
        {f > 0.004 && <circle
          cx={tam / 2}
          cy={tam / 2}
          r={r}
          stroke={cor ?? "var(--acento)"}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * f} ${c}`}
          transform={`rotate(-90 ${tam / 2} ${tam / 2})`}
        />}
      </svg>
      <span>{children ?? (f > 0 && f < 0.01 ? "<1%" : `${Math.round(f * 100)}%`)}</span>
    </div>
  );
}
