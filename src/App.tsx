import { createHashRouter, NavLink, Outlet, RouterProvider, ScrollRestoration } from "react-router-dom";
import { Icone } from "./componentes/Icone";
import { Biblioteca } from "./telas/Biblioteca";
import { Explorar } from "./telas/Explorar";
import { CursoTela } from "./telas/Curso";
import { AulaTela } from "./telas/Aula";
import { TrilhasTela, TrilhaTela } from "./telas/Trilhas";
import { Caderno } from "./telas/Caderno";
import { Ajustes } from "./telas/Ajustes";
import { AvisoAtualizacao } from "./componentes/AvisoAtualizacao";

const NAV = [
  { to: "/", rotulo: "Estante", icone: "estante", end: true },
  { to: "/explorar", rotulo: "Explorar", icone: "explorar" },
  { to: "/trilhas", rotulo: "Trilhas", icone: "trilha" },
  { to: "/caderno", rotulo: "Caderno", icone: "caderno" },
  { to: "/ajustes", rotulo: "Ajustes", icone: "ajustes" },
];

function Moldura() {
  return (
    <div className="moldura">
      <nav className="lateral" aria-label="Navegação principal">
        <div className="marca">
          <img src="./icone.svg" alt="" width={30} height={30} />
          <div>
            <strong>Studium</strong>
            <small>sua universidade aberta</small>
          </div>
        </div>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="nav-item">
            <Icone nome={n.icone} tam={20} />
            <span>{n.rotulo}</span>
          </NavLink>
        ))}
        <p className="lateral-rodape">
          Conteúdo do <a href="https://ocw.mit.edu" target="_blank" rel="noreferrer">MIT OpenCourseWare</a>, CC BY-NC-SA. Projeto independente, sem vínculo com o MIT.
        </p>
      </nav>
      <main className="conteudo">
        <Outlet />
      </main>
      <AvisoAtualizacao />
      <ScrollRestoration />
    </div>
  );
}

const router = createHashRouter([
  {
    element: <Moldura />,
    children: [
      { path: "/", element: <Biblioteca /> },
      { path: "/explorar", element: <Explorar /> },
      { path: "/curso/:slug", element: <CursoTela /> },
      { path: "/curso/:slug/aula/:item", element: <AulaTela /> },
      { path: "/trilhas", element: <TrilhasTela /> },
      { path: "/trilha/:id", element: <TrilhaTela /> },
      { path: "/caderno", element: <Caderno /> },
      { path: "/ajustes", element: <Ajustes /> },
      { path: "*", element: <Biblioteca /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
