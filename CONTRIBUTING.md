# Contributing to Studium

Thanks for helping! Issues and pull requests are welcome in English or Portuguese.

## Setup

Requirements: Node.js 22+, Python 3.10+ (stdlib only) for the catalog pipeline, and, for the desktop app, Rust (stable) plus the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```bash
npm install
npm run dev            # web app at http://localhost:5173
npx tsc -b             # type-check
npm run build          # production build in dist/
npm run tauri dev      # desktop app (needs Rust)
```

## Project layout

| Path | What |
|---|---|
| `pipeline/coletar.py` | Downloads the OCW catalog and per-course file lists from `api.learn.mit.edu` into `pipeline/bruto/` (cached, git-ignored). |
| `pipeline/montar.py` | Builds `public/data/`: groups editions into courses, sorts lectures, attaches notes/solutions, resolves tracks. |
| `pipeline/trilhas.json` | Curated degree tracks. |
| `src/telas/` | Screens (Biblioteca, Explorar, Curso, Aula, Trilhas, Caderno, Ajustes). |
| `src/dados/` | Catalog loading/search (`catalogo.ts`) and local database (`db.ts`, Dexie/IndexedDB). |
| `src-tauri/` | Desktop app (Rust, Tauri 2) and the self-updater (`src/atualizacao.rs`). |

Code identifiers and comments are in Portuguese; that's intentional.

## Adding or editing a degree track

1. Edit `pipeline/trilhas.json`. Each step lists one or more course numbers in order of preference (`"nums": ["18.06SC", "18.06"]`); the first one that exists on OCW is used.
2. Run `cd pipeline && python3 montar.py`. It warns about numbers that don't exist on OCW.
3. Check the track in the app and open a PR. Please say which official MIT degree chart (or other source) the order comes from.

## Things to keep stable

- **Progress keys.** Lecture progress is keyed by the OCW resource name in the URL (`/resources/<name>/`) and by the edition slug. Changing how `chave_item` works in `montar.py` would orphan everyone's progress.
- **Desktop port.** The desktop app serves the UI at `http://localhost:47813`. IndexedDB is per-origin, so changing the port empties users' shelves.

## Releases (maintainers)

1. Bump `version` in `package.json` (the desktop app reads it from there).
2. Add a `## x.y.z` section to `CHANGELOG.md`; it becomes the release notes and the "what changed?" text in the in-app update prompt.
3. `git tag vx.y.z && git push origin vx.y.z`. The `Desktop` workflow builds and signs the installers for all platforms and publishes the release; installed apps pick it up automatically.
