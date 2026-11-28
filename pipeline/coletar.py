#!/usr/bin/env python3
"""Coleta o catálogo do MIT OpenCourseWare pela API pública do MIT Learn.

O navegador não pode chamar a API direto (ela não manda cabeçalho CORS),
então este script baixa tudo uma vez e gera arquivos JSON estáticos que o
app lê. Só usa a biblioteca padrão.

Etapas (cada uma usa cache em pipeline/bruto/, então dá pra rodar de novo):
  1. lista de cursos          -> bruto/cursos.json
  2. arquivos de cada curso   -> bruto/conteudo/<id>.json
  2b. menu/ordem do site      -> bruto/nav/<id>.json (só cursos com vídeo)
  3. `python3 montar.py` transforma o bruto em public/data/

Uso: python3 coletar.py [--forcar] [--threads 6] [--so-lista]
"""
import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

API = "https://api.learn.mit.edu/api/v1"
AQUI = Path(__file__).resolve().parent
BRUTO = AQUI / "bruto"
UA = "Studium/0.1 (app de estudo pessoal; catálogo estático)"


def pegar(url: str, tentativas: int = 4) -> dict:
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001 - rede é rede
            if i == tentativas - 1:
                raise
            espera = 2 ** i * 2
            print(f"  ! {e} — nova tentativa em {espera}s", file=sys.stderr)
            time.sleep(espera)
    raise RuntimeError("inalcançável")


def paginar(url: str | None) -> list:
    itens = []
    while url:
        d = pegar(url)
        itens.extend(d["results"])
        url = d.get("next")
    return itens


def coletar_lista(forcar: bool) -> list:
    destino = BRUTO / "cursos.json"
    if destino.exists() and not forcar:
        return json.loads(destino.read_text())
    print("Baixando lista de cursos…")
    cursos = paginar(f"{API}/courses/?platform=ocw&limit=100")
    destino.write_text(json.dumps(cursos, ensure_ascii=False))
    print(f"  {len(cursos)} cursos")
    return cursos


def coletar_conteudo(curso: dict, forcar: bool) -> tuple[int, int]:
    destino = BRUTO / "conteudo" / f"{curso['id']}.json"
    if destino.exists() and not forcar:
        return curso["id"], -1
    campos = ("title", "url", "youtube_id", "content_type", "content_feature_type",
              "file_extension", "key", "image_src", "description")
    itens = paginar(f"{API}/courses/{curso['id']}/contentfiles/?limit=100")
    enxuto = [{k: x.get(k) for k in campos} for x in itens]
    destino.write_text(json.dumps(enxuto, ensure_ascii=False))
    return curso["id"], len(enxuto)


OCW = "https://ocw.mit.edu"
RE_NAV = re.compile(r'href="(/courses/[^/"]+/(?:pages|video_galleries)/[^"#?]+/)"')
RE_REC = re.compile(r'/courses/[^/"]+/resources/([^/"?#]+)/')
MIN_VIDEOS_NAV = 3


def pegar_texto(url: str, tentativas: int = 4) -> str:
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return ""
            if i == tentativas - 1:
                raise
        except Exception:  # noqa: BLE001
            if i == tentativas - 1:
                raise
        time.sleep(2 ** i * 2)
    return ""


def coletar_navegacao(curso: dict, forcar: bool) -> tuple[int, int]:
    """Ordem oficial do curso: o menu do site e, em cada página dele, os recursos
    linkados na ordem em que aparecem. É daqui que sai a ordem das sessões dos
    cursos Scholar (cujos vídeos não têm número no título) e a ordem das galerias
    de vídeo. Só para cursos com vídeos; os outros não precisam."""
    destino = BRUTO / "nav" / f"{curso['id']}.json"
    if destino.exists() and not forcar:
        return curso["id"], -1
    conteudo = BRUTO / "conteudo" / f"{curso['id']}.json"
    if not conteudo.exists():
        return curso["id"], -1
    videos = sum(1 for a in json.loads(conteudo.read_text()) if a.get("youtube_id"))
    if videos < MIN_VIDEOS_NAV:
        return curso["id"], -1
    base = (curso.get("url") or "").rstrip("/")
    html = pegar_texto(base + "/")
    paginas: list[dict] = []
    vistas: set[str] = set()

    def visitar(c: str, avo: str = "") -> None:
        # Em profundidade: unidade -> parte -> sessão, na ordem em que o site lista.
        if c in vistas or len(vistas) >= 500:
            return
        vistas.add(c)
        try:
            d = json.loads(pegar_texto(OCW + c + "data.json") or "{}")
        except json.JSONDecodeError:
            d = {}
        conteudo = d.get("content") or ""
        recursos = list(dict.fromkeys(RE_REC.findall(conteudo)))
        recursos += [v for v in (d.get("videos") or []) if isinstance(v, str)]
        paginas.append({
            "u": OCW + c,
            "t": (d.get("title") or "").strip(),
            "pai": (d.get("parent_title") or "").strip(),
            "avo": avo,
            "galeria": "/video_galleries/" in c,
            "rec": list(dict.fromkeys(recursos)),
        })
        for filho in dict.fromkeys(RE_NAV.findall(conteudo)):
            if filho.startswith(c) and filho != c:
                visitar(filho, (d.get("parent_title") or "").strip())

    for c in dict.fromkeys(RE_NAV.findall(html)):
        visitar(c)
    destino.write_text(json.dumps(paginas, ensure_ascii=False))
    return curso["id"], len(paginas)


def rodar(nome: str, f, cursos: list, forcar: bool, threads: int) -> None:
    feitos = 0
    with ThreadPoolExecutor(threads) as ex:
        futuros = {ex.submit(f, c, forcar): c for c in cursos}
        for fu in as_completed(futuros):
            feitos += 1
            try:
                cid, n = fu.result()
                if n >= 0 and feitos % 50 == 0:
                    print(f"  {nome} {feitos}/{len(cursos)} (último: {cid}, {n})", flush=True)
            except Exception as e:  # noqa: BLE001
                print(f"  ERRO em {futuros[fu]['id']}: {e}", file=sys.stderr)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--forcar", action="store_true", help="ignora o cache")
    ap.add_argument("--threads", type=int, default=6)
    ap.add_argument("--so-lista", action="store_true")
    a = ap.parse_args()

    (BRUTO / "conteudo").mkdir(parents=True, exist_ok=True)
    (BRUTO / "nav").mkdir(parents=True, exist_ok=True)
    cursos = coletar_lista(a.forcar)
    if a.so_lista:
        return
    rodar("arquivos", coletar_conteudo, cursos, a.forcar, a.threads)
    rodar("navegação", coletar_navegacao, cursos, a.forcar, a.threads)
    print("Pronto. Agora rode: python3 montar.py")


if __name__ == "__main__":
    main()
