#!/usr/bin/env python3
"""Coleta o catálogo do MIT OpenCourseWare pela API pública do MIT Learn.

O navegador não pode chamar a API direto (ela não manda cabeçalho CORS),
então este script baixa tudo uma vez e gera arquivos JSON estáticos que o
app lê. Só usa a biblioteca padrão.

Etapas (cada uma usa cache em pipeline/bruto/, então dá pra rodar de novo):
  1. lista de cursos          -> bruto/cursos.json
  2. arquivos de cada curso   -> bruto/conteudo/<id>.json
  3. `python3 montar.py` transforma o bruto em public/data/

Uso: python3 coletar.py [--forcar] [--threads 6] [--so-lista]
"""
import argparse
import json
import sys
import time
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


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--forcar", action="store_true", help="ignora o cache")
    ap.add_argument("--threads", type=int, default=6)
    ap.add_argument("--so-lista", action="store_true")
    a = ap.parse_args()

    (BRUTO / "conteudo").mkdir(parents=True, exist_ok=True)
    cursos = coletar_lista(a.forcar)
    if a.so_lista:
        return
    feitos = 0
    with ThreadPoolExecutor(a.threads) as ex:
        futuros = {ex.submit(coletar_conteudo, c, a.forcar): c for c in cursos}
        for f in as_completed(futuros):
            feitos += 1
            try:
                cid, n = f.result()
                if n >= 0 and feitos % 50 == 0:
                    print(f"  {feitos}/{len(cursos)} (último: {cid}, {n} arquivos)", flush=True)
            except Exception as e:  # noqa: BLE001
                print(f"  ERRO em {futuros[f]['id']}: {e}", file=sys.stderr)
    print("Pronto. Agora rode: python3 montar.py")


if __name__ == "__main__":
    main()
