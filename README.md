# Studium — sua universidade aberta

Uma biblioteca pessoal para estudar pelos cursos do [MIT OpenCourseWare](https://ocw.mit.edu): você coloca na estante as disciplinas que está fazendo, segue trilhas completas (Economia, Ciência da Computação, Matemática, Física…), marca aula por aula, anota, guarda trechos dos vídeos e acompanha a sequência de dias estudados.

**Webapp:** https://ludoviciphilip.github.io/studium/ (funciona no celular e pode ser instalado como app)
**Desktop:** instaladores para Linux, Windows e macOS na página de [Releases](../../releases).

## O que ele resolve

O OCW publica mais de 2.500 cursos, mas a mesma disciplina aparece várias vezes (14.01 de 2011, 14.01SC, 14.01 de 2023…), os números do Departamento 6 mudaram em 2022 (6.006 virou 6.1210), e não existe noção de progresso. O Studium:

- **agrupa as edições** de cada disciplina e indica a melhor para quem estuda sozinho (com vídeo, Scholar, mais recente);
- organiza cada curso em **aulas, notas, exercícios (com a solução anexada) e provas**;
- toca o vídeo ali mesmo, **retoma de onde você parou** e marca a aula como concluída ao chegar no fim;
- tem **anotações por aula** (com `[12:34]` clicável), **trechos** marcados no tempo do vídeo (tecla `M`) e **favoritas**;
- **trilhas** curadas a partir das grades do MIT, e trilhas próprias;
- estatísticas: dias seguidos, horas na semana, calendário de estudo.

Tudo fica **só no seu aparelho** (IndexedDB). Para levar o progresso de um aparelho para outro, use *Ajustes → Exportar/Importar backup*.

## Como funciona por dentro

```
pipeline/coletar.py   baixa o catálogo pela API pública do MIT Learn (api.learn.mit.edu)
pipeline/montar.py    agrupa edições em obras, organiza aulas/materiais, resolve as trilhas
pipeline/trilhas.json trilhas curadas (edite aqui)
public/data/          saída estática: catalogo.json + cursos/<slug>.json + trilhas.json
src/                  React + TypeScript (Vite), Dexie (IndexedDB), PWA
src-tauri/            app desktop em Rust (Tauri 2), servindo o mesmo front por http://localhost:47813
```

O navegador não consegue chamar a API do MIT direto (sem CORS), por isso o catálogo é gerado antes e publicado como JSON estático. Um workflow do GitHub Actions atualiza tudo toda segunda-feira.

## Desenvolvimento

```bash
npm install
npm run dev                      # webapp em http://localhost:5173
npm run tauri dev                # app desktop
npm run tauri build              # instaladores
cd pipeline && python3 coletar.py && python3 montar.py   # atualizar o catálogo (~25 min na primeira vez)
```

No Linux o app desktop usa WebKitGTK; para os vídeos tocarem são necessários os plugins do GStreamer
(Arch: `gst-plugins-base gst-plugins-good gst-plugins-bad gst-libav`; o AppImage já vem com eles).

## Licenças

Código: MIT. Conteúdo dos cursos: © MIT e respectivos autores, publicado pelo MIT OpenCourseWare sob [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Projeto independente, sem vínculo com o MIT.
