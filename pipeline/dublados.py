#!/usr/bin/env python3
"""Descobre quais vídeos das trilhas já têm áudio em português no YouTube.

Gera public/data/dublados.json: {"gerado": "...", "pt": [ids]}. Só lê os metadados, com yt-dlp;
não baixa vídeo nem áudio. O cache em pipeline/bruto/dublados.json permite interromper e retomar.
Uso: python3 pipeline/dublados.py [--refazer]
"""
import json
import re
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / "public/data"
CACHE = RAIZ / "pipeline/bruto/dublados.json"
trava = threading.Lock()
seguidas = 0  # falhas em sequência: sinal de bloqueio do YouTube


def ids_das_trilhas() -> list[str]:
    obras = {o["k"]: o for o in json.loads((DADOS / "catalogo.json").read_text())["obras"]}
    ids: dict[str, None] = {}
    for t in json.loads((DADOS / "trilhas.json").read_text()):
        for b in t["blocos"]:
            for p in b["passos"]:
                f = DADOS / "cursos" / f"{obras[p['obra']]['eds'][0]}.json"
                if f.exists():
                    ids.update(dict.fromkeys(re.findall(r'"yt": ?"([\w-]{11})"', f.read_text())))
    return list(ids)


def tem_pt(yt: str) -> bool | None:
    try:
        r = subprocess.run(["yt-dlp", "-J", "--no-warnings", "--sleep-requests", "0.5",
                            f"https://www.youtube.com/watch?v={yt}"], capture_output=True, text=True, timeout=120)
        formatos = json.loads(r.stdout)["formats"]
    except (subprocess.TimeoutExpired, ValueError, KeyError, TypeError):
        return None
    return any((f.get("language") or "").startswith("pt") for f in formatos if f.get("acodec") != "none")


def main() -> None:
    cache = json.loads(CACHE.read_text()) if CACHE.exists() and "--refazer" not in sys.argv else {}
    todos = ids_das_trilhas()
    faltam = [i for i in todos if i not in cache]
    print(f"{len(todos)} vídeos, {len(faltam)} a verificar", flush=True)

    def um(yt: str) -> None:
        global seguidas
        if seguidas >= 25:
            return
        r = tem_pt(yt)
        with trava:
            seguidas = seguidas + 1 if r is None else 0
            if r is not None:
                cache[yt] = r
            if len(cache) % 50 == 0:
                CACHE.write_text(json.dumps(cache))

    with ThreadPoolExecutor(3) as ex:
        list(ex.map(um, faltam))
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(cache))
    pt = sorted(i for i in todos if cache.get(i))
    sem = sum(i not in cache for i in todos)
    (DADOS / "dublados.json").write_text(json.dumps({"gerado": date.today().isoformat(), "pt": pt}, separators=(",", ":")) + "\n")
    print(f"{len(pt)} com português; {sem} sem resposta" + (" (parou: o YouTube está recusando)" if seguidas >= 25 else ""))


if __name__ == "__main__":
    main()
