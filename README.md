<div align="center">

<img src="public/icone.svg" width="88" alt="Studium logo" />

# Studium

**Your open university: a study library for MIT OpenCourseWare.**<br/>
Track your progress lecture by lecture, follow complete degree tracks, take notes and bookmark key moments in the videos.
It's free, there's no account, and your data stays on your device.

[![Web app](https://img.shields.io/badge/web%20app-open-c8553d?style=flat-square)](https://ludoviciphilip.github.io/studium/)
[![Latest release](https://img.shields.io/github/v/release/ludoviciphilip/studium?style=flat-square&label=desktop&color=3d6fc8)](https://github.com/ludoviciphilip/studium/releases/latest)
[![Pages](https://img.shields.io/github/actions/workflow/status/ludoviciphilip/studium/pages.yml?style=flat-square&label=deploy)](https://github.com/ludoviciphilip/studium/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-5c8a6b?style=flat-square)](LICENSE)
![Platforms](https://img.shields.io/badge/platforms-web%20%C2%B7%20Android%20%C2%B7%20iOS%20%C2%B7%20Linux%20%C2%B7%20Windows%20%C2%B7%20macOS-8a5c9e?style=flat-square)

[**Open the web app**](https://ludoviciphilip.github.io/studium/) ·
[**Download for desktop**](https://github.com/ludoviciphilip/studium/releases/latest) ·
[Leia em português](README.pt-BR.md)

<img src="docs/images/hero.webp" alt="Studium home screen on desktop and a lecture on a phone" width="100%" />

</div>

> [!NOTE]
> The interface is in **Brazilian Portuguese** for now. The course content (videos, notes, problem sets) is MIT's original English material.

## Why

[MIT OpenCourseWare](https://ocw.mit.edu) publishes the material of more than 2,500 MIT courses for free, and the material itself is excellent. Studying from it on your own is harder than it should be:

- **The same course shows up several times.** 14.01 from 2011, 14.01SC and 14.01 from 2023 are separate pages. In 2022 Course 6 was renumbered, so 6.006 became 6.1210.
- **There's no sense of progress.** Nothing remembers which lecture you're on, where you stopped in the video, or what you wrote about it.
- **There's no path.** You can't easily see what a full Economics or Computer Science degree looks like, or which course comes next.

Studium keeps MIT's content as it is and puts a study layer on top of it.

## Features

| | |
|---|---|
| 📚 **Your shelf** | Add the courses you're taking. Each one shows up as a book with its progress, grouped as *studying*, *want to study*, *paused* or *done*. |
| 🧭 **Degree tracks** | Curated tracks built from MIT's degree requirements: **Economics (Course 14)**, **Computer Science (6-3)**, **Mathematics (18)**, **Physics (8)**, plus a short **Finance & Quant** track. You can also build your own. |
| 🗂️ **Editions grouped** | 2,588 published editions are grouped into 2,196 courses. Each course points to the edition that works best for self-study: it has lecture videos, it's an OCW Scholar edition, or it's the newest. Old and new Course 6 numbers count as the same course. |
| ▶️ **Lecture view** | The video plays inside the app and picks up where you left off. A lecture is marked done automatically at 92%. Lecture notes are attached to the matching video, and problem-set solutions sit next to their problem sets. |
| ✍️ **Notes & highlights** | Notes save automatically, one per lecture. Writing `[12:34]` in a note creates a link back to that moment in the video. Press **M** to bookmark a moment with a comment and a colour. You can also star lectures. |
| 🔥 **Study stats** | Your daily streak, hours in the last 7 days, lectures finished and an 18-week calendar of the days you studied. |
| 📓 **Notebook** | All your notes, highlights and favourites in one place. You can search them and export everything to Markdown. |
| 🔒 **Local-first** | Your data is stored on your device (IndexedDB), with no account and no server. To move your progress to another device, export a JSON backup and import it there. |
| 🖥️ **Desktop app** | A small Rust/Tauri app for Linux, Windows and macOS. It updates itself, and every update is signed. |

<table>
  <tr>
    <td width="50%"><img src="docs/images/aula.webp" alt="Lecture view with video and lined notes (dark theme)" /><br/><sub><b>Lecture view.</b> The video plays next to your notes, and timestamps in the notes are clickable.</sub></td>
    <td width="50%"><img src="docs/images/trilha.webp" alt="Economics degree track with progress per course" /><br/><sub><b>Degree track.</b> Every course in order, with your progress and the edition you're following.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/curso.webp" alt="Course page with lectures and progress" /><br/><sub><b>Course page.</b> Lectures, notes, problem sets and exams, with an edition picker.</sub></td>
    <td><img src="docs/images/explorar.webp" alt="Search across all MIT OCW courses" /><br/><sub><b>Explore.</b> Search by course number, title, instructor or topic, and filter to courses with videos or OCW Scholar editions.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/caderno.webp" alt="Notebook with all highlights" /><br/><sub><b>Notebook.</b> Every highlight and note, searchable.</sub></td>
    <td align="center"><img src="docs/images/celular-painel.webp" alt="Home screen on a phone (dark theme)" width="45%" />&nbsp;<img src="docs/images/celular-aula.webp" alt="Lecture on a phone" width="45%" /><br/><sub><b>On your phone.</b> Install it to your home screen as an app (PWA).</sub></td>
  </tr>
</table>

## Get it

### Web and phone

Open **<https://ludoviciphilip.github.io/studium/>**. To install it as an app, use your browser's *Install app* option, or *Add to Home Screen* on Android and iOS.

### Desktop

Download the file for your system from the [latest release](https://github.com/ludoviciphilip/studium/releases/latest):

| System | File | Updates itself? |
|---|---|---|
| Windows 10/11 | `Studium_x.y.z_x64-setup.exe` | ✅ |
| macOS (Apple Silicon & Intel) | `Studium_x.y.z_universal.dmg` | ✅ |
| Linux (any distro) | `Studium_x.y.z_amd64.AppImage` | ✅ |
| Debian / Ubuntu | `Studium_x.y.z_amd64.deb` | ❌ shows a link to the new version |

The installers aren't code-signed by Apple or Microsoft yet. The first time you open the app, Windows SmartScreen or macOS Gatekeeper may ask you to confirm. On macOS, right-click the app and choose **Open**.

On Linux the desktop app uses WebKitGTK. The AppImage already includes the GStreamer plugins it needs to play video. If you use the `.deb` or build it yourself, install `gstreamer1.0-plugins-good`, `gstreamer1.0-plugins-bad` and `gstreamer1.0-libav` (on Arch: `gst-plugins-good gst-plugins-bad gst-libav`).
On Linux, the AppImage uses your system's `webkit2gtk-4.1` when it is compatible (much smoother); set `STUDIUM_WEBKIT=embutido` to force the bundled copy.
If the window opens blank on some GPU/driver combination, start it with `WEBKIT_DISABLE_DMABUF_RENDERER=1` (slower, but always works).

## How it works

```
pipeline/coletar.py     downloads the OCW catalog from MIT Learn's public API (api.learn.mit.edu)
pipeline/montar.py      groups editions into courses, builds lecture lists and resolves the tracks
pipeline/trilhas.json   the curated degree tracks (edit these to change or add a track)
public/data/            static output: catalogo.json, cursos/<slug>.json, trilhas.json
src/                    React + TypeScript (Vite), Dexie/IndexedDB, PWA (vite-plugin-pwa)
src-tauri/              desktop app in Rust (Tauri 2), serving the same UI at http://localhost:47813
```

The MIT Learn API doesn't allow browsers to call it directly (no CORS headers), so the catalog is downloaded ahead of time and published as static JSON. A GitHub Actions workflow refreshes it every Monday. The videos are MIT OpenCourseWare's own YouTube videos, played through the YouTube embed.

## Development

```bash
npm install
npm run dev            # web app at http://localhost:5173
npm run tauri dev      # desktop app
npm run tauri build    # desktop installers

# refresh the course catalog (~25 min the first time, then cached in pipeline/bruto/)
cd pipeline && python3 coletar.py && python3 montar.py
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for details, including how to add a degree track and how releases work.

## Alternatives

- **[MIT OpenCourseWare](https://ocw.mit.edu)** is the original site, with every course page, download packages and the full material. Studium links back to it for every lecture and file.
- **[MIT Learn](https://learn.mit.edu)** is MIT's catalog of all its learning resources. It lets you save courses to lists, but it doesn't track lecture-level progress.
- **[OSSU](https://github.com/ossu/computer-science)** and **[TeachYourselfCS](https://teachyourselfcs.com)** are excellent curated curricula, but they're lists to follow, not tools.
- **[Class Central](https://www.classcentral.com)** is a search engine for MOOCs across many providers.

Studium is for people who want to actually work through OCW courses, with a shelf, progress and notes, without signing up anywhere.

## License and credits

The code is under the [MIT License](LICENSE).

The course content is © MIT and its authors. It's published by [MIT OpenCourseWare](https://ocw.mit.edu) under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Studium is an independent project with no affiliation to MIT. "MIT" and "MIT OpenCourseWare" are trademarks of the Massachusetts Institute of Technology.
