import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

// Tipos mínimos da IFrame API do YouTube.
interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  seekTo(s: number, allow: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getPlaybackRate(): number;
  setPlaybackRate(r: number): void;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: unknown) => YTPlayer; PlayerState: Record<string, number> };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiP: Promise<void> | null = null;
function carregarApi() {
  apiP ??= new Promise<void>((ok) => {
    if (window.YT?.Player) return ok();
    const antes = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      antes?.();
      ok();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return apiP;
}

export interface ControleVideo {
  tempo(): number;
  duracao(): number;
  irPara(s: number): void;
  tocando(): boolean;
  alternar(): void;
  pular(ds: number): void;
}

interface Props {
  id: string;
  inicio?: number;
  /** chamado ~1x/s enquanto toca: (posição, duração) */
  aoTique?: (pos: number, dur: number) => void;
  aoTerminar?: () => void;
}

export const YouTube = forwardRef<ControleVideo, Props>(function YouTube({ id, inicio = 0, aoTique, aoTerminar }, ref) {
  const caixa = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const cb = useRef({ aoTique, aoTerminar });
  cb.current = { aoTique, aoTerminar };

  useImperativeHandle(ref, () => ({
    tempo: () => player.current?.getCurrentTime?.() ?? 0,
    duracao: () => player.current?.getDuration?.() ?? 0,
    irPara: (s) => {
      player.current?.seekTo(s, true);
      player.current?.playVideo();
    },
    tocando: () => player.current?.getPlayerState?.() === 1,
    alternar: () => {
      const p = player.current;
      if (!p) return;
      if (p.getPlayerState() === 1) p.pauseVideo();
      else p.playVideo();
    },
    pular: (ds) => {
      const p = player.current;
      if (p) p.seekTo(Math.max(0, p.getCurrentTime() + ds), true);
    },
  }));

  useEffect(() => {
    let vivo = true;
    let timer: number | undefined;
    const alvo = document.createElement("div");
    caixa.current?.appendChild(alvo);
    carregarApi().then(() => {
      if (!vivo || !window.YT) return;
      player.current = new window.YT.Player(alvo, {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        playerVars: { rel: 0, modestbranding: 1, start: Math.floor(inicio), playsinline: 1, origin: location.origin },
        events: {
          onStateChange: (ev: { data: number }) => {
            if (ev.data === 0) cb.current.aoTerminar?.();
          },
        },
      });
      timer = window.setInterval(() => {
        const p = player.current;
        if (p?.getPlayerState?.() === 1) cb.current.aoTique?.(p.getCurrentTime(), p.getDuration());
      }, 1000);
    });
    return () => {
      vivo = false;
      clearInterval(timer);
      try {
        player.current?.destroy();
      } catch {
        /* já foi */
      }
      player.current = null;
      if (caixa.current) caixa.current.innerHTML = "";
    };
    // o início só importa na criação
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return <div className="video" ref={caixa} />;
});
