export type Tema = "sistema" | "claro" | "escuro";

export const temaAtual = (): Tema => (localStorage.getItem("tema") as Tema) || "sistema";

export function aplicarTema(t: Tema = temaAtual()) {
  localStorage.setItem("tema", t);
  const escuro = t === "escuro" || (t === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.tema = escuro ? "escuro" : "claro";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", escuro ? "#16130f" : "#f6f1e7");
}

matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (temaAtual() === "sistema") aplicarTema("sistema");
});
