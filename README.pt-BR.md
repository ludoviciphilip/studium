<div align="center">

<img src="public/icone.svg" width="88" alt="Logo do Studium" />

# Studium

**Sua universidade aberta: uma biblioteca de estudos para o MIT OpenCourseWare.**<br/>
Acompanhe o progresso aula a aula, siga trilhas de graduação completas, anote e marque os trechos importantes dos vídeos.
É grátis, não tem cadastro, e seus dados ficam no seu aparelho.

[![Webapp](https://img.shields.io/badge/webapp-abrir-c8553d?style=flat-square)](https://ludoviciphilip.github.io/studium/)
[![Última versão](https://img.shields.io/github/v/release/ludoviciphilip/studium?style=flat-square&label=desktop&color=3d6fc8)](https://github.com/ludoviciphilip/studium/releases/latest)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-5c8a6b?style=flat-square)](LICENSE)

[**Abrir o webapp**](https://ludoviciphilip.github.io/studium/) ·
[**Baixar para computador**](https://github.com/ludoviciphilip/studium/releases/latest) ·
[Read in English](README.md)

<img src="docs/images/hero.webp" alt="Tela inicial do Studium no computador e uma aula no celular" width="100%" />

</div>

## Por quê

O [MIT OpenCourseWare](https://ocw.mit.edu) publica de graça o material de mais de 2.500 disciplinas do MIT, e o material é ótimo. Só que estudar por ele sozinho é mais difícil do que deveria:

- **A mesma disciplina aparece várias vezes.** O 14.01 de 2011, o 14.01SC e o 14.01 de 2023 são páginas separadas. Em 2022 o Departamento 6 mudou a numeração, e o 6.006 virou 6.1210.
- **Não existe noção de progresso.** Nada guarda em que aula você está, onde parou no vídeo ou o que anotou sobre ela.
- **Não existe caminho.** Não é fácil ver como é uma graduação inteira de Economia ou de Ciência da Computação, nem qual curso vem depois.

O Studium não muda o conteúdo do MIT. Ele só coloca uma camada de estudo por cima.

## O que ele faz

| | |
|---|---|
| 📚 **Sua estante** | Coloque os cursos que está fazendo. Cada um aparece como um livro com o progresso, separado em *estudando*, *quero estudar*, *pausado* e *concluído*. |
| 🧭 **Trilhas de graduação** | Trilhas montadas a partir das grades do MIT: **Ciência Econômica (Dep. 14)**, **Ciência da Computação (6-3)**, **Matemática (18)**, **Física (8)** e uma curta de **Finanças e Modelagem Quantitativa**. Dá também para montar as suas. |
| 🗂️ **Edições agrupadas** | As 2.588 edições publicadas viram 2.196 disciplinas. Cada uma indica a edição mais indicada para estudar sozinho: com vídeo, OCW Scholar ou a mais recente. Os números antigos e novos do Dep. 6 contam como a mesma disciplina. |
| ▶️ **Tela da aula** | O vídeo toca dentro do app e continua de onde você parou. A aula é marcada como concluída sozinha aos 92%. As notas de aula ficam junto do vídeo certo, e as soluções ficam ao lado das listas de exercícios. |
| ✍️ **Anotações e trechos** | Uma anotação por aula, salva sozinha. Escrever `[12:34]` cria um link para aquele momento do vídeo. A tecla **M** marca um trecho com comentário e cor. Dá também para favoritar aulas. |
| 🔥 **Estatísticas** | Dias seguidos de estudo, horas nos últimos 7 dias, aulas concluídas e um calendário das últimas 18 semanas. |
| 📓 **Caderno** | Todas as anotações, trechos e favoritas num lugar só, com busca e exportação para Markdown. |
| 🔒 **Seus dados com você** | Tudo fica no seu aparelho (IndexedDB), sem conta e sem servidor. Para levar o progresso para outro aparelho, exporte um backup em JSON e importe lá. |
| 🖥️ **App para computador** | Um app leve em Rust/Tauri para Linux, Windows e macOS. Ele se atualiza sozinho, e toda atualização é assinada. |

<table>
  <tr>
    <td width="50%"><img src="docs/images/aula.webp" alt="Tela da aula com vídeo e anotações (tema escuro)" /><br/><sub><b>Aula.</b> O vídeo fica ao lado do caderno, e os tempos nas anotações são clicáveis.</sub></td>
    <td width="50%"><img src="docs/images/trilha.webp" alt="Trilha de Ciência Econômica com o progresso de cada curso" /><br/><sub><b>Trilha.</b> Os cursos em ordem, com o seu progresso e a edição que você está seguindo.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/curso.webp" alt="Página do curso com aulas e progresso" /><br/><sub><b>Curso.</b> Aulas, notas, exercícios e provas, com escolha de edição.</sub></td>
    <td><img src="docs/images/explorar.webp" alt="Busca em todos os cursos do MIT OCW" /><br/><sub><b>Explorar.</b> Busca por número, título, professor ou tema, com filtros de vídeo-aulas e OCW Scholar.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/caderno.webp" alt="Caderno com todos os trechos marcados" /><br/><sub><b>Caderno.</b> Todos os trechos e anotações, com busca.</sub></td>
    <td align="center"><img src="docs/images/celular-painel.webp" alt="Tela inicial no celular (tema escuro)" width="45%" />&nbsp;<img src="docs/images/celular-aula.webp" alt="Aula no celular" width="45%" /><br/><sub><b>No celular.</b> Dá para instalar na tela inicial como app (PWA).</sub></td>
  </tr>
</table>

## Como usar

### No navegador e no celular

Abra **<https://ludoviciphilip.github.io/studium/>**. Para instalar como app, use a opção *Instalar app* do navegador, ou *Adicionar à tela de início* no Android e no iPhone.

### No computador

Baixe o arquivo do seu sistema na [última versão](https://github.com/ludoviciphilip/studium/releases/latest):

| Sistema | Arquivo | Atualiza sozinho? |
|---|---|---|
| Windows 10/11 | `Studium_x.y.z_x64-setup.exe` | ✅ |
| macOS (Apple Silicon e Intel) | `Studium_x.y.z_universal.dmg` | ✅ |
| Linux (qualquer distro) | `Studium_x.y.z_amd64.AppImage` | ✅ |
| Debian / Ubuntu | `Studium_x.y.z_amd64.deb` | ❌ mostra o link da versão nova |

Os instaladores ainda não têm assinatura da Apple nem da Microsoft. Na primeira vez que você abrir o app, o SmartScreen do Windows ou o Gatekeeper do macOS podem pedir confirmação. No macOS, clique com o botão direito no app e escolha **Abrir**.

No Linux o app usa o WebKitGTK. O AppImage já vem com os plugins do GStreamer que o vídeo precisa. Se usar o `.deb` ou compilar você mesmo, instale `gstreamer1.0-plugins-good`, `gstreamer1.0-plugins-bad` e `gstreamer1.0-libav` (no Arch: `gst-plugins-good gst-plugins-bad gst-libav`).
No Linux, o AppImage usa o `webkit2gtk-4.1` do sistema quando ele é compatível, o que deixa tudo bem mais fluido. Para forçar a cópia embutida, use `STUDIUM_WEBKIT=embutido`.
Se a janela abrir em branco em alguma combinação de placa de vídeo e driver, abra com `WEBKIT_DISABLE_DMABUF_RENDERER=1` (fica mais lento, mas sempre funciona).

## Como funciona por dentro

```
pipeline/coletar.py     baixa o catálogo do OCW pela API pública do MIT Learn (api.learn.mit.edu)
pipeline/montar.py      agrupa as edições em disciplinas, monta as listas de aulas e resolve as trilhas
pipeline/trilhas.json   as trilhas curadas (edite aqui para mudar ou criar uma trilha)
public/data/            saída estática: catalogo.json, cursos/<slug>.json, trilhas.json
src/                    React + TypeScript (Vite), Dexie/IndexedDB, PWA (vite-plugin-pwa)
src-tauri/              app desktop em Rust (Tauri 2), servindo a mesma interface em http://localhost:47813
```

A API do MIT Learn não deixa o navegador chamá-la direto (não manda cabeçalhos CORS). Por isso o catálogo é baixado antes e publicado como JSON estático. Um workflow do GitHub Actions atualiza tudo toda segunda-feira. Os vídeos são os do próprio canal do MIT OpenCourseWare no YouTube, tocados pelo player do YouTube.

## Desenvolvimento

```bash
npm install
npm run dev            # webapp em http://localhost:5173
npm run tauri dev      # app desktop
npm run tauri build    # instaladores

# atualizar o catálogo (~25 min na primeira vez; depois fica em cache em pipeline/bruto/)
cd pipeline && python3 coletar.py && python3 montar.py
```

Mais detalhes no [CONTRIBUTING.md](CONTRIBUTING.md), inclusive como criar uma trilha e como funcionam as versões.

## Alternativas

- **[MIT OpenCourseWare](https://ocw.mit.edu)** é o site original, com todas as páginas dos cursos, pacotes para download e o material completo. O Studium leva de volta para ele em cada aula e arquivo.
- **[MIT Learn](https://learn.mit.edu)** é o catálogo do MIT com todos os seus recursos de aprendizado. Dá para salvar cursos em listas, mas não acompanha o progresso aula a aula.
- **[OSSU](https://github.com/ossu/computer-science)** e **[TeachYourselfCS](https://teachyourselfcs.com)** são ótimos currículos curados, mas são listas para seguir, não ferramentas.
- **[Class Central](https://www.classcentral.com)** é um buscador de MOOCs de várias plataformas.

O Studium é para quem quer de fato percorrer os cursos do OCW, com estante, progresso e anotações, sem se cadastrar em lugar nenhum.

## Licença e créditos

O código está sob a [licença MIT](LICENSE).

O conteúdo dos cursos é © MIT e respectivos autores. Ele é publicado pelo [MIT OpenCourseWare](https://ocw.mit.edu) sob [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br). O Studium é um projeto independente, sem vínculo com o MIT. "MIT" e "MIT OpenCourseWare" são marcas do Massachusetts Institute of Technology.
