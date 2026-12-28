// Formato dos JSON gerados por pipeline/montar.py (chaves curtas para o catálogo ficar leve).

export interface Edicao {
  s: string;        // slug da edição no OCW (id estável): 14-01-principles-of-microeconomics-fall-2023
  n: string;        // número principal: 14.01
  o: string;        // chave da obra (disciplina) a que pertence
  x: string[];      // números cross-listed
  t: string;        // título
  a?: number;       // ano
  sem: string;      // semestre (Fall, Spring…)
  p: string[];      // professores
  img?: string;
  alt: string;
  nv: string[];     // níveis: undergraduate, graduate
  dep: string[];    // departamentos
  dn: string[];     // ids dos departamentos
  tp: string[];     // tópicos
  f: string[];      // features do OCW (Lecture Videos, Problem Sets…)
  d: string;        // descrição curta
  c: Record<string, number>; // contagem por seção + videos
  sc: boolean;      // OCW Scholar
}

export interface Obra {
  k: string;
  nums: string[];
  t: string;
  eds: string[];    // slugs, a mais indicada primeiro
}

export interface Catalogo {
  gerado: string;
  fonte: string;
  edicoes: Edicao[];
  obras: Obra[];
}

export interface Anexo {
  t: string;
  u: string;
  sol?: number;
  k?: string;   // item do próprio curso (abre dentro do app)
  v?: number;   // é vídeo
}

export interface Item {
  k: string;        // chave estável do recurso (progresso usa isto)
  t: string;
  u: string;        // página do recurso no OCW
  tipo: "video" | "pdf" | "arquivo";
  yt?: string;
  n?: string;
  ax?: Anexo[];
  g?: string;       // unidade/módulo do curso (cursos organizados em sessões)
}

export interface Secao { id: string; t: string; itens: Item[] }

export interface Curso {
  s: string;
  d: string;
  u: string;
  secoes: Secao[];
  pag?: { t: string; u: string }[]; // páginas do site do curso (Syllabus, Calendar…)
  ant?: Record<string, string>;     // chave antiga -> chave atual (itens fundidos)
}

export interface PassoTrilha { nums: string[]; obra: string; nota?: string; opcional?: boolean }
export interface BlocoTrilha { titulo: string; passos: PassoTrilha[] }
/** Material de fora do OCW para estudar antes da trilha. Não conta no progresso. */
export interface PreparoTrilha {
  titulo: string;
  texto?: string;
  itens: { titulo: string; url: string; fonte: string; nota?: string; opcional?: boolean }[];
}
export interface Trilha {
  id: string;
  titulo: string;
  subtitulo?: string;
  descricao?: string;
  cor: string;
  preparo?: PreparoTrilha; // campo à parte: versões antigas do app desktop o ignoram
  blocos: BlocoTrilha[];
  propria?: boolean;
}
