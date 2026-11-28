const P: Record<string, string> = {
  estante: "M4 4h3v16H4zM9 6h3v14H9zM14 4l3 .6-2.6 15.4-3-.6zM3 21h18",
  explorar: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM21 21l-5-5",
  trilha: "M5 19c3 0 3-4 6-4s3-6 6-6M5 19a2 2 0 1 0 0 .01M17 9a2 2 0 1 0 0 .01M11 15a2 2 0 1 0 0 .01",
  caderno: "M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M10 8h5M10 12h5",
  ajustes: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  play: "M7 4l13 8-13 8z",
  pdf: "M7 3h7l5 5v13H7zM14 3v5h5M9.5 13h5M9.5 17h5",
  arquivo: "M7 3h7l5 5v13H7zM14 3v5h5",
  estrela: "M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  nota: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  marcador: "M6 3h12v18l-6-4-6 4z",
  externo: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  voltar: "M15 5l-7 7 7 7",
  avancar: "M9 5l7 7-7 7",
  mais: "M12 5v14M5 12h14",
  lixo: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  fogo: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  relogio: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3 2",
  baixar: "M12 4v11M7 10l5 5 5-5M5 20h14",
  subir: "M12 20V9M7 14l5-5 5 5M5 4h14",
  x: "M6 6l12 12M18 6L6 18",
  lua: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
};

export function Icone({ nome, tam = 18, cheio = false, className }: { nome: keyof typeof P | string; tam?: number; cheio?: boolean; className?: string }) {
  return (
    <svg
      className={className}
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill={cheio ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={P[nome] ?? ""} />
    </svg>
  );
}
