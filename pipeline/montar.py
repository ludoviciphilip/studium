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


RE_AULA = re.compile(r"^\s*(lec(ture)?s?|ses(sion)?\.?|class|aula|l)\s*\d", re.I)


def montar_curso(arquivos: list) -> tuple[list, dict, list]:
    """Devolve (secoes, contagens, paginas)."""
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
        eh_video = a.get("content_type") == "video" or bool(a.get("youtube_id"))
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

    # Anexa notas de aula ao vídeo de mesmo número.
    aulas = por_secao["aulas"]
    if aulas and any(a.get("tipo") == "video" for a in aulas):
        por_num = {a["_num"]: a for a in aulas if a.get("_num")}
        sobra = []
        for nota in por_secao["leituras"]:
            alvo = por_num.get(nota.get("_num")) if nota.get("_num") else None
            ehnota = re.search(r"lec|lecture|summary|notes|slides", (nota["t"] + nota["k"]).lower())
            if alvo is not None and ehnota:
                alvo.setdefault("ax", []).append({"t": nota["t"], "u": nota["u"]})
            else:
                sobra.append(nota)
        por_secao["leituras"] = sobra
    elif not aulas and por_secao["leituras"]:
        # Curso sem vídeo: as notas de aula numeradas viram a espinha do curso.
        numeradas = [n for n in por_secao["leituras"] if n.get("_num")]
        if len(numeradas) >= 3:
            por_secao["aulas"] = numeradas
            por_secao["leituras"] = [n for n in por_secao["leituras"] if not n.get("_num")]

    # Soluções viram anexo do enunciado de mesmo número.
    for sec in ("exercicios", "provas"):
        itens = por_secao[sec]
        enunciados = {i["_num"]: i for i in itens if i.get("_num") and not i.get("_sol")}
        resto = []
        for i in itens:
            alvo = enunciados.get(i.get("_num")) if i.get("_sol") and i.get("_num") else None
            if alvo is not None:
                alvo.setdefault("ax", []).append({"t": i["t"], "u": i["u"], "sol": 1})
            else:
                resto.append(i)
        por_secao[sec] = resto

    secoes = []
    for sid, titulo in SECOES:
        itens = por_secao.get(sid) or []
        if not itens:
            continue
        for i in itens:
            n = i.pop("_num", None)
            if n:
                i["n"] = f"{n[0]}{n[1]}"
            i.pop("_sol", None)
            i.pop("_semf", None)
        secoes.append({"id": sid, "t": titulo, "itens": itens})
    cont = {s["id"]: len(s["itens"]) for s in secoes}
    cont["videos"] = sum(1 for s in secoes for i in s["itens"] if i.get("yt"))
    paginas.sort(key=lambda p: (p["t"].lower() != "syllabus", p["t"].lower()))
    return secoes, cont, paginas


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


def nota_edicao(e: dict) -> tuple:
    """Quanto maior, mais indicada para estudar sozinho."""
    c = e.get("c") or {}
    tem_video = c.get("videos", 0) >= 5 or "Lecture Videos" in e["f"]
    material = sum(1 for f in e["f"] if f in ("Problem Sets", "Problem Set Solutions", "Exams", "Exam Solutions", "Lecture Notes"))
    sem = SEMESTRE_ORDEM.get((e.get("sem") or "").lower(), 1)
    return (tem_video, e["sc"], material >= 3, e.get("a") or 0, sem)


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
        secoes, cont, paginas = montar_curso(arquivos)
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
        (SAIDA / "cursos" / f"{e['s']}.json").write_text(json.dumps(completo, ensure_ascii=False, separators=(",", ":")))

    # Agrupa em obras; a melhor edição primeiro.
    grupos: dict[str, list] = defaultdict(list)
    for e in edicoes:
        grupos[e["o"]].append(e)
    obras = []
    for k, eds in grupos.items():
        eds.sort(key=nota_edicao, reverse=True)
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
