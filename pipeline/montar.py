#!/usr/bin/env python3
"""Transforma o bruto baixado por coletar.py nos JSON estáticos do app.

Saída em public/data/:
  catalogo.json         — todas as edições (compacto) + obras agrupadas
  cursos/<slug>.json    — aulas e materiais de cada edição
  trilhas.json          — trilhas curadas (de pipeline/trilhas.json), já resolvidas

Ideias centrais:
  * Uma "obra" é a disciplina (14.01 Microeconomia). Uma "edição" é uma oferta
    publicada (14.01 Fall 2023, 14.01SC Fall 2011…). O OCW mostra as edições
    soltas; aqui elas ficam agrupadas e a melhor para autodidata vem primeiro.
  * A chave de progresso de um item é o nome do recurso na URL do OCW
    (…/resources/<nome>/). Ela é estável entre reconstruções do catálogo, então
    nunca mude a regra de `chave_item` sem migração.
"""
import html
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

AQUI = Path(__file__).resolve().parent
BRUTO = AQUI / "bruto"
SAIDA = AQUI.parent / "public" / "data"

# Renumeração do Departamento 6 (2022). Junta edições antigas e novas na mesma obra.
ALIAS = {
    "6.0001": "6.100A", "6.0002": "6.100B", "6.009": "6.1010", "6.031": "6.1020",
    "6.005": "6.1020", "6.042": "6.1200", "6.006": "6.1210", "6.046": "6.1220",
    "6.004": "6.1910", "6.033": "6.1800", "6.034": "6.4100", "6.036": "6.3900",
    "6.003": "6.3000", "6.041": "6.3700", "6.035": "6.1100", "6.828": "6.1810",
    "6.824": "6.5840", "6.854": "6.5210", "6.045": "6.1400", "6.840": "6.5400",
    "6.172": "6.1060", "6.837": "6.4400", "6.867": "6.7900", "6.002": "6.2000",
    "6.01": "6.0101", "6.111": "6.2050", "6.851": "6.5060", "6.890": "6.5440",
    "6.858": "6.5660", "6.857": "6.1600", "6.849": "6.5810",
}

SEMESTRE_ORDEM = {"spring": 1, "summer": 2, "fall": 3, "january iap": 0, "iap": 0}

# feature do OCW -> seção do app
SECOES = [
    ("aulas", "Aulas"),
    ("leituras", "Notas e leituras"),
    ("exercicios", "Exercícios"),
    ("provas", "Provas"),
    ("extras", "Recitações e resoluções"),
    ("outros", "Outros materiais"),
]
FEATURE_SECAO = {
    "Lecture Videos": "aulas",
    "Lecture Notes": "leituras", "Readings": "leituras", "Open Textbooks": "leituras",
    "Online Textbooks": "leituras", "Lecture Audio": "aulas",
    "Problem Sets": "exercicios", "Problem Set Solutions": "exercicios",
    "Assignments": "exercicios", "Written Assignments": "exercicios",
    "Programming Assignments": "exercicios", "Programming Assignments with Examples": "exercicios",
    "Projects": "exercicios", "Projects with Examples": "exercicios",
    "Design Assignments": "exercicios", "Activity Assignments": "exercicios",
    "Exams": "provas", "Exam Solutions": "provas", "Exams with Solutions": "provas",
    "Practice Exams": "provas", "Supplemental Exam Materials": "provas",
    "Problem-solving Videos": "extras", "Recitation Videos": "extras",
    "Tutorial Videos": "extras", "Demonstration Videos": "extras",
    "Workshop Videos": "extras", "Other Video": "extras", "Competition Videos": "extras",
    "Simulation Videos": "extras", "Media Assignments": "exercicios",
    "Videos": "extras",  # vira "aulas" se o curso não tiver Lecture Videos (ver _semf)
    "Laboratory Assignments": "exercicios", "Multiple Assignment Types": "exercicios",
    "Written Assignments with Examples": "exercicios", "Activity Assignments with Examples": "exercicios",
    "Presentation Assignments": "exercicios", "Presentation Assignments with Examples": "exercicios",
    "Design Assignments with Examples": "exercicios",
    "Problem-solving Notes": "leituras", "Recitations": "leituras", "Tutorials": "leituras",
}

RE_NUM = re.compile(
    r"\b(?:lec(?:ture)?s?|sessions?|ses|class|recitation|rec|r|problem\s*sets?|psets?|ps|hw|homework|"
    r"assignments?|exams?|quiz(?:zes)?|midterm|chapters?|ch|units?|weeks?|parts?|l|day|topic|module)"
    r"\s*[\.#:]?\s*(\d{1,3})([a-z]?)\b", re.I)
RE_INICIO = re.compile(r"^\s*(\d{1,3})([a-z]?)\s*[\.:)\-–]\s*")
RE_SLUG_NUM = re.compile(
    r"(?:^|[_\-\s])(?:lec|lecture|lect|ses|session|ps|pset|hw|rec|recit|exam|quiz|assn|assign|asgn|graph|notes|ch|chap|"
    r"sol|soln|lab|proj|unit|week|wk|l|q|p|r|s)[_-]?(\d{1,3})([a-z]?)(?=[_\-\s.]|pdf|$)", re.I)


def limpa_html(s: str | None) -> str:
    if not s:
        return ""
    s = re.sub(r"<br\s*/?>|</p>", "\n", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = re.sub(r"\{\{[^}]*\}\}", "", s)  # shortcodes do Hugo
    return re.sub(r"[ \t]+", " ", re.sub(r"\n{3,}", "\n\n", s)).strip()


def slug_edicao(url: str) -> str:
    m = re.search(r"/courses/([^/]+)/?", url or "")
    return m.group(1) if m else ""


def chave_item(url: str) -> str:
    m = re.search(r"/resources/([^/?#]+)/?", url or "")
    return m.group(1) if m else re.sub(r"\W+", "-", url or "")[-60:]


def chave_obra(numero: str) -> str:
    n = numero.strip().upper()
    n = re.sub(r"SC$", "", n)           # OCW Scholar = mesma disciplina
    n = re.sub(r"(?<=\d)J$", "", n)     # J = cross-listed
    return ALIAS.get(n, n)


def numero_de(titulo: str, chave: str) -> tuple[int, str] | None:
    for rx, alvo in ((RE_NUM, titulo), (RE_INICIO, titulo), (RE_SLUG_NUM, titulo), (RE_SLUG_NUM, chave)):
        m = rx.search(alvo)
        if m:
            return int(m.group(1)), m.group(2).lower()
    return None


def ordem(item: dict) -> tuple:
    n = item.get("_num")
    t = item["t"].lower()
    intro = t.startswith(("introduction", "course introduction", "welcome", "about this course", "overview"))
    natural = [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", t)]
    if intro and not n:
        return (0, 0, "", natural)
    if n:
        return (1, n[0], n[1], natural)
    return (2, 0, "", natural)


def ignorar(arq: dict) -> bool:
    t = (arq.get("title") or "").lower()
    ext = (arq.get("file_extension") or "").lower()
    url = arq.get("url") or ""
    if ext in (".srt", ".vtt", ".webvtt") or url.endswith(("_captions_webvtt/", "_transcript_webvtt/")):
        return True
    if t.endswith((" transcript", " captions")) or "_transcript_pdf/" in url or "_captions" in url:
        return True
    if arq.get("content_type") == "image" or ext in (".jpg", ".jpeg", ".png", ".gif", ".svg"):
        return True
    return False


ROTULOS_ARQUIVO = [
    (r"sum(mary)?", "Resumo da aula"), (r"sol(ution)?s?|soln", "Soluções"), (r"prob|ps|pset|assn|hw", "Exercícios"),
    (r"rec(it)?", "Recitação"), (r"graph", "Gráficos"), (r"lec|notes|slides", "Notas de aula"),
    (r"exam|quiz|midterm|final", "Prova"), (r"code|py", "Código"),
]


def rotulo_arquivo(t: str, k: str) -> str:
    """'MIT18_06SCF11_Ses1.1sum.pdf' -> 'Resumo da aula'. Títulos legíveis ficam como estão."""
    if not re.match(r"^(MIT|mit)\d|^[\w.-]+\.(pdf|zip|py|m|nb)$", t):
        return t
    resto = re.sub(r"^mit\d+_\w+?(f|s|sp|fa|iap)\d\d_", "", k.lower())
    ses = re.search(r"ses(?:sion)?[_-]?(\d+)(?:[.-](\d+))?", resto)
    prefixo = f"Sessão {ses.group(1)}{'.' + ses.group(2) if ses.group(2) else ''}" if ses else ""
    if ses:
        resto = resto[ses.end():]
    for rx, nome in ROTULOS_ARQUIVO:
        if re.search(rf"(^|[_\d.-])({rx})(\d|[_.-]|pdf|$)", resto):
            return f"{prefixo} · {nome}" if prefixo else nome
    return f"{prefixo} (PDF)" if prefixo else t


RE_AULA = re.compile(r"^\s*(lec(ture)?s?|ses(sion)?\.?|class|aula|l)\s*\d", re.I)


def chave_num(t: str) -> tuple:
    """Números do começo do título: 'Lecture 12: …' -> (12,), '10.3 Comments' -> (10, 3)."""
    m = re.match(r"^\D{0,24}?(\d+(?:\.\d+)*)([a-z])?\b", t, re.I)
    if not m:
        return ()
    return tuple(int(x) for x in m.group(1).split(".")) + ((m.group(2).lower(),) if m.group(2) else ())


def posicoes(nav: list | None) -> tuple[dict, dict]:
    """Da navegação do site: posição de cada recurso na ordem oficial do curso e
    a página de sessão (não galeria) que o linka primeiro."""
    pos: dict[str, int] = {}
    sessao: dict[str, dict] = {}
    for p in nav or []:
        if p["u"].rstrip("/").endswith(("/resource-index", "/download", "/related-resources")):
            continue  # índices que listam tudo: não dizem nada sobre a ordem
        for r in p["rec"]:
            pos.setdefault(r, len(pos))
            if not p["galeria"]:
                sessao.setdefault(r, p)
    return pos, sessao


def montar_curso(arquivos: list, nav: list | None = None) -> tuple[list, dict, list, dict]:
    """Devolve (secoes, contagens, paginas, chaves_antigas)."""
    pos, sessao = posicoes(nav)
    por_secao: dict[str, list] = defaultdict(list)
    paginas = []
    vistos = set()
    for a in arquivos:
        if a.get("content_type") == "page":
            t = (a.get("title") or "").strip()
            if t and not t.startswith("-") and a.get("url"):
                paginas.append({"t": t, "u": a["url"]})
            continue
        if ignorar(a):
            continue
        k = chave_item(a.get("url") or "")
        if not k or k in vistos:
            continue
        vistos.add(k)
        feats = a.get("content_feature_type") or []
        ext = (a.get("file_extension") or "").lower()
        eh_video = a.get("content_type") == "video" or (bool(a.get("youtube_id")) and ext not in (".pdf", ".srt", ".vtt"))
        secao = next((FEATURE_SECAO[f] for f in feats if f in FEATURE_SECAO), None)
        sem_feature = secao is None or (secao == "extras" and "Videos" in feats and len(feats) == 1)
        if secao is None:
            secao = "extras" if eh_video else "outros"
        t = re.sub(r"\s+", " ", (a.get("title") or k)).strip()
        item = {"k": k, "t": t, "u": a.get("url")}
        if eh_video:
            item["tipo"] = "video"
            if a.get("youtube_id"):
                item["yt"] = a["youtube_id"]
        else:
            item["tipo"] = "pdf" if (a.get("file_extension") or "").lower() == ".pdf" or a.get("content_type") == "pdf" else "arquivo"
        if any("Solution" in f for f in feats) or re.search(r"\bsol(ution)?s?\b|_sol", t.lower() + " " + k.lower()):
            item["_sol"] = True
        item["_num"] = numero_de(t, k)
        if sem_feature and eh_video:
            item["_semf"] = True
        por_secao[secao].append(item)

    # O mesmo vídeo publicado duas vezes (o OCW cria cópias "-1" sem feature, comum
    # nos cursos Scholar). Fica uma só; a chave descartada aponta para a que ficou,
    # para o app migrar o progresso de quem já tinha marcado a outra.
    ant: dict[str, str] = {}
    # Chave = vídeo + título: os "clips" do 18.01SC são trechos diferentes do mesmo vídeo.
    por_yt: dict[tuple, list] = defaultdict(list)
    for sec, itens in por_secao.items():
        for i in itens:
            if i.get("yt"):
                por_yt[(i["yt"], re.sub(r"\W+", "", i["t"].lower()))].append((sec, i))
    descartar = set()
    for lst in por_yt.values():
        if len(lst) < 2:
            continue
        # fica a cópia que o site linka (é a que as páginas de sessão usam)…
        lst.sort(key=lambda si: (-pos.get(si[1]["k"], 10**9), si[0] == "aulas", not si[1].get("_semf"),
                                 not re.search(r"-\d+$", si[1]["k"])), reverse=True)
        sec_fica, fica = lst[0]
        for _, i in lst[1:]:
            ant[i["k"]] = fica["k"]
            descartar.add(id(i))
        # …mas na melhor seção entre as cópias (se uma era aula, é aula)
        if sec_fica != "aulas" and any(s == "aulas" for s, _ in lst):
            descartar.add(id(fica))
            novo = dict(fica)
            novo.pop("_semf", None)
            por_secao["aulas"].append(novo)
    if descartar:
        for sec in list(por_secao):
            por_secao[sec] = [i for i in por_secao[sec] if id(i) not in descartar]

    # Vídeos sem feature nenhuma num curso sem "Lecture Videos": provavelmente são as aulas.
    if not por_secao["aulas"]:
        sem_feature = [i for i in por_secao["extras"] if i.get("_semf")]
        if len(sem_feature) >= 3:
            por_secao["aulas"] = sem_feature
            por_secao["extras"] = [i for i in por_secao["extras"] if not i.get("_semf")]

    for s in por_secao.values():
        s.sort(key=ordem)

    # Se quase tudo em "aulas" se chama "Lecture N", o resto (revisões de prova, entrevistas…) vai para extras.
    aulas = por_secao["aulas"]
    if len(aulas) >= 5:
        tipicas = [a for a in aulas if RE_AULA.match(a["t"])]
        if len(tipicas) >= 0.6 * len(aulas):
            intro = lambda a: ordem(a)[0] == 0  # noqa: E731
            fora = [a for a in aulas if a not in tipicas and not intro(a)]
            if fora:
                por_secao["aulas"] = [a for a in aulas if a not in fora]
                por_secao["extras"] = sorted(por_secao["extras"] + fora, key=ordem)

    # Ordem das aulas, do mais confiável para o menos:
    #  1. uma galeria de vídeos do site que cubra a seção (é uma lista ordenada à mão);
    #  2. numeração própria e sem repetição ("Lecture 12", "10.3") — a ordem atual;
    #  3. a ordem das páginas do site (menu em profundidade), p. ex. sessões Scholar
    #     sem número ou "Clip 1/2/3" que se repetem em cada sessão.
    if nav:
        galerias = [p for p in nav if p["galeria"]]
        for sid in ("aulas", "extras"):
            itens = por_secao[sid]
            if len(itens) < 2:
                continue
            ordem_site: dict | None = None
            for g in galerias:
                pg = {r: n for n, r in enumerate(g["rec"])}
                if sum(1 for i in itens if i["k"] in pg) >= 0.7 * len(itens):
                    ordem_site = pg
                    break
            if ordem_site is None:
                chaves = [chave_num(i["t"]) for i in itens]
                com_num = [c for c in chaves if c]
                if len(com_num) >= 0.8 * len(itens) and len(set(com_num)) >= 0.9 * len(com_num):
                    continue
                if sum(1 for i in itens if i["k"] in pos) >= 0.7 * len(itens):
                    ordem_site = pos
            if ordem_site:
                o = ordem_site
                por_secao[sid] = sorted(itens, key=lambda i: (i["k"] not in o, o.get(i["k"], 0), ordem(i)))

    # Anexa notas de aula ao vídeo de mesmo número.
    aulas = por_secao["aulas"]
    if aulas and any(a.get("tipo") == "video" for a in aulas):
        por_num = {a["_num"]: a for a in aulas if a.get("_num")}
        sobra = []
        for nota in por_secao["leituras"]:
            alvo = por_num.get(nota.get("_num")) if nota.get("_num") else None
            ehnota = re.search(r"lec|lecture|summary|notes|slides", (nota["t"] + nota["k"]).lower())
            if alvo is not None and ehnota:
                alvo.setdefault("ax", []).append({"t": rotulo_arquivo(nota["t"], nota["k"]), "u": nota["u"]})
            else:
                sobra.append(nota)
        por_secao["leituras"] = sobra
    elif not aulas and por_secao["leituras"]:
        # Curso sem vídeo: as notas de aula numeradas viram a espinha do curso.
        numeradas = [n for n in por_secao["leituras"] if n.get("_num")]
        if len(numeradas) >= 3:
            por_secao["aulas"] = numeradas
            por_secao["leituras"] = [n for n in por_secao["leituras"] if not n.get("_num")]

    # Soluções viram anexo do enunciado: primeiro pelo nome do arquivo sem o
    # "sol"/"prob" (ses1-1prob <-> ses1-1sol), depois pelo número.
    def base(k: str) -> str:
        return re.sub(r"[_-]?(solutions?|soln|sol|problems?|prob|questions?)(?=[_-]|pdf$|$)", "", k)

    for sec in ("exercicios", "provas"):
        itens = por_secao[sec]
        enunciados = {i["_num"]: i for i in itens if i.get("_num") and not i.get("_sol")}
        por_base = {base(i["k"]): i for i in itens if not i.get("_sol")}
        resto = []
        for i in itens:
            alvo = None
            if i.get("_sol"):
                alvo = por_base.get(base(i["k"]))
                if alvo is None and i.get("_num"):
                    alvo = enunciados.get(i["_num"])
            if alvo is not None:
                alvo.setdefault("ax", []).append({"t": i["t"], "u": i["u"], "sol": 1})
            else:
                resto.append(i)
        por_secao[sec] = resto

    # Cursos organizados em sessões (Scholar): a página de cada sessão linka a aula
    # e o material dela (resumo, exercício e solução, recitação). Isso vira anexo
    # da aula, e a unidade (página-mãe) vira o grupo que aparece como cabeçalho.
    if nav and por_secao["aulas"]:
        aulas = por_secao["aulas"]
        ids_aulas = {id(a) for a in aulas}
        todos = {i["k"]: i for its in por_secao.values() for i in its}
        por_pagina: dict[str, list] = defaultdict(list)
        for a in aulas:
            p = sessao.get(a["k"])
            if p:
                por_pagina[p["u"]].append(a)
        grupos = set()
        for p in nav:
            ligadas = por_pagina.get(p["u"], [])
            if p["galeria"] or not ligadas:
                continue
            rotulo = " · ".join(x for x in (p.get("avo"), p["pai"]) if x) or p["t"]
            for a in ligadas:
                a.setdefault("_g", rotulo)
                grupos.add(a["_g"])
            if len(ligadas) != 1:
                continue  # página de semana/lista: dá o grupo, mas não é sessão de uma aula só
            a = ligadas[0]
            ja = {x["u"] for x in a.get("ax", [])}
            for r in p["rec"]:
                it = todos.get(r)
                if not it or id(it) in ids_aulas or it["u"] in ja:
                    continue
                # dentro da própria sessão, "Sessão 1.1 · Resumo da aula" vira só "Resumo da aula"
                ax = {"t": rotulo_arquivo(it["t"], it["k"]).split(" · ")[-1], "u": it["u"], "k": it["k"]}
                if it.get("yt"):
                    ax["v"] = 1
                if it.get("_sol"):
                    ax["sol"] = 1
                a.setdefault("ax", []).append(ax)
                ja.add(it["u"])
                for sub in it.get("ax", []):  # a solução que já estava presa ao enunciado
                    if sub.get("sol") and sub["u"] not in ja:
                        a["ax"].append({"t": "Soluções", "u": sub["u"], "sol": 1})
                        ja.add(sub["u"])
        if len(grupos) >= 2:
            ultimo = None
            for a in aulas:  # já estão na ordem do site: sem grupo = continua o anterior
                ultimo = a.get("_g") or ultimo
                if ultimo:
                    a["g"] = ultimo
        for a in aulas:
            a.pop("_g", None)

    secoes = []
    for sid, titulo in SECOES:
        itens = por_secao.get(sid) or []
        if not itens:
            continue
        for i in itens:
            n = i.pop("_num", None)
            if n:
                i["n"] = f"{n[0]}{n[1]}"
            legivel = rotulo_arquivo(i["t"], i["k"])
            if legivel != i["t"]:  # "MIT14_01SCF11_assn01.pdf" -> "Exercícios 1"
                i["t"] = f"{legivel} {n[0]}{n[1]}" if n and "Sessão" not in legivel else legivel
            i.pop("_sol", None)
            i.pop("_semf", None)
        secoes.append({"id": sid, "t": titulo, "itens": itens})
    cont = {s["id"]: len(s["itens"]) for s in secoes}
    cont["videos"] = sum(1 for s in secoes for i in s["itens"] if i.get("yt"))
    paginas.sort(key=lambda p: (p["t"].lower() != "syllabus", p["t"].lower()))
    return secoes, cont, paginas, ant


def melhor_run(c: dict) -> dict:
    runs = c.get("runs") or []
    for r in runs:
        if r.get("id") == c.get("best_run_id"):
            return r
    return runs[0] if runs else {}


def edicao(c: dict, cont: dict) -> dict | None:
    slug = slug_edicao(c.get("url") or "")
    if not slug:
        return None
    nums = (c.get("course") or {}).get("course_numbers") or []
    prim = next((n["value"] for n in nums if n.get("listing_type") == "primary"), None)
    prim = prim or (c.get("readable_id") or "").split("+")[0]
    run = melhor_run(c)
    img = (run.get("image") or c.get("image") or {}) or {}
    sem = (run.get("semester") or "").strip()
    topicos = c.get("topics") or []
    pais = {t.get("parent") for t in topicos}
    folhas = [t["name"] for t in topicos if t["id"] not in pais] or [t["name"] for t in topicos]
    desc = limpa_html(c.get("description"))
    return {
        "s": slug,
        "n": prim,
        "o": chave_obra(prim),
        "x": [n["value"] for n in nums if n.get("listing_type") != "primary"],
        "t": (c.get("title") or "").strip(),
        "a": run.get("year"),
        "sem": sem,
        "p": [i.get("full_name") for i in (run.get("instructors") or []) if i.get("full_name")][:4],
        "img": img.get("url"),
        "alt": img.get("alt") or "",
        "nv": [lv["code"] for lv in (run.get("level") or [])],
        "dep": [d["name"] for d in (c.get("departments") or [])],
        "dn": [d["department_id"] for d in (c.get("departments") or [])],
        "tp": folhas[:5],
        "f": c.get("course_feature") or [],
        "d": desc[:320] + ("…" if len(desc) > 320 else ""),
        "c": cont,
        "sc": prim.upper().endswith("SC"),
    }


def volume(e: dict) -> int:
    """Quantos itens de estudo a edição tem de fato (aulas, leituras, exercícios…)."""
    c = e.get("c") or {}
    return sum(v for k, v in c.items() if k != "videos") + c.get("videos", 0)


def nota_edicao(e: dict, maior_volume: int = 0) -> tuple:
    """Quanto maior, mais indicada para estudar sozinho: com vídeo, Scholar, a mais
    completa (conta o material que existe mesmo, não as etiquetas do OCW — a de
    2019 do 8.02 tem etiquetas mas veio vazia) e, entre as completas, a mais nova."""
    c = e.get("c") or {}
    tem_video = c.get("videos", 0) >= 5
    completa = volume(e) >= 0.8 * maior_volume
    sem = SEMESTRE_ORDEM.get((e.get("sem") or "").lower(), 1)
    return (tem_video, e["sc"], completa, e.get("a") or 0, sem)


def main() -> None:
    cursos = json.loads((BRUTO / "cursos.json").read_text())
    (SAIDA / "cursos").mkdir(parents=True, exist_ok=True)
    edicoes, faltando, feats = [], 0, Counter()
    for c in cursos:
        arq_p = BRUTO / "conteudo" / f"{c['id']}.json"
        arquivos = json.loads(arq_p.read_text()) if arq_p.exists() else []
        if not arq_p.exists():
            faltando += 1
        for a in arquivos:
            feats.update(a.get("content_feature_type") or ["(nenhuma)"])
        nav_p = BRUTO / "nav" / f"{c['id']}.json"
        nav = json.loads(nav_p.read_text()) if nav_p.exists() else None
        secoes, cont, paginas, ant = montar_curso(arquivos, nav)
        e = edicao(c, cont)
        if not e:
            continue
        edicoes.append(e)
        completo = {
            "s": e["s"],
            "d": limpa_html(c.get("full_description") or c.get("description")),
            "u": c.get("url"),
            "secoes": secoes,
            "pag": paginas[:40],
        }
        if ant:
            completo["ant"] = ant
        (SAIDA / "cursos" / f"{e['s']}.json").write_text(json.dumps(completo, ensure_ascii=False, separators=(",", ":")))

    # Agrupa em obras; a melhor edição primeiro.
    grupos: dict[str, list] = defaultdict(list)
    for e in edicoes:
        grupos[e["o"]].append(e)
    obras = []
    for k, eds in grupos.items():
        maior = max(volume(e) for e in eds)
        eds.sort(key=lambda e: nota_edicao(e, maior), reverse=True)
        nums = sorted({e["n"] for e in eds})
        obras.append({"k": k, "nums": nums, "t": eds[0]["t"], "eds": [e["s"] for e in eds]})
    obras.sort(key=lambda o: [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", o["k"])])

    catalogo = {
        "gerado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "fonte": "MIT OpenCourseWare via api.learn.mit.edu — conteúdo sob CC BY-NC-SA 4.0",
        "edicoes": edicoes,
        "obras": obras,
    }
    (SAIDA / "catalogo.json").write_text(json.dumps(catalogo, ensure_ascii=False, separators=(",", ":")))

    # Trilhas curadas
    indice = {o["k"]: o for o in obras}
    trilhas_src = AQUI / "trilhas.json"
    if trilhas_src.exists():
        trilhas = json.loads(trilhas_src.read_text())
        for tr in trilhas:
            for bloco in tr["blocos"]:
                for passo in bloco["passos"]:
                    achou = next((chave_obra(n) for n in passo["nums"] if chave_obra(n) in indice), None)
                    if not achou:
                        print(f"  ! trilha {tr['id']}: nenhum de {passo['nums']} existe no OCW", file=sys.stderr)
                    passo["obra"] = achou
                bloco["passos"] = [p for p in bloco["passos"] if p["obra"]]
        (SAIDA / "trilhas.json").write_text(json.dumps(trilhas, ensure_ascii=False, indent=1))

    com_aulas = sum(1 for e in edicoes if e["c"].get("aulas"))
    print(f"{len(edicoes)} edições, {len(obras)} obras, {com_aulas} com aulas, {faltando} sem conteúdo baixado")
    print("features mais comuns:", feats.most_common(45))


if __name__ == "__main__":
    main()
