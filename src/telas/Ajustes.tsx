import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { apagarTudo, db, exportar, importar } from "../dados/db";
import { definirPreferenciaEdicao, preferenciaEdicao, useCatalogo, type PreferenciaEdicao } from "../dados/catalogo";
import { aplicarTema, temaAtual, type Tema } from "../tema";
import { Icone } from "../componentes/Icone";
import { autoVerificar, definirAutoVerificar, ehDesktop, instalar, PAGINA_RELEASES, useAtualizacao, verificar, versaoApp } from "../desktop";


export function Ajustes() {
  const [tema, setTema] = useState<Tema>(temaAtual());
  const [edicao, setEdicao] = useState<PreferenciaEdicao>(preferenciaEdicao());
  const [msg, setMsg] = useState("");
  const arq = useRef<HTMLInputElement>(null);
  const { dado: ind } = useCatalogo();
  const contagem = useLiveQuery(async () => ({
    cursos: await db.estante.count(),
    feitos: await db.progresso.where("feito").equals(1).count(),
    notas: await db.notas.count(),
    trechos: await db.trechos.count(),
    persistente: (await navigator.storage?.persisted?.()) ?? false,
  }), []);

  const baixar = async () => {
    const json = await exportar();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(json)], { type: "application/json" }));
    a.download = `studium-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    localStorage.setItem("ultimoBackup", String(Date.now()));
    setMsg("Backup baixado.");
  };
  const restaurar = async (f: File, substituir: boolean) => {
    try {
      await importar(JSON.parse(await f.text()), substituir);
      setMsg(substituir ? "Backup restaurado (dados anteriores substituídos)." : "Backup mesclado com os dados atuais.");
    } catch (e) {
      setMsg(`Erro: ${(e as Error).message}`);
    }
  };

  return (
    <div className="pagina estreita">
      <header className="cabecalho"><h1>Ajustes</h1></header>

      <section className="painel">
        <h2>Aparência</h2>
        <div className="segmentado">
          {(["sistema", "claro", "escuro"] as Tema[]).map((t) => (
            <button key={t} className={tema === t ? "ativo" : ""} onClick={() => { setTema(t); aplicarTema(t); }}>
              {t === "sistema" ? "Do sistema" : t === "claro" ? "Papel" : "Noite"}
            </button>
          ))}
        </div>
      </section>

      <section className="painel">
        <h2>Edição dos cursos</h2>
        <p className="mudo">Muitas disciplinas foram publicadas mais de uma vez. Qual abrir quando o curso ainda não está na sua estante?</p>
        <div className="segmentado">
          {(["completa", "recente"] as PreferenciaEdicao[]).map((p) => (
            <button key={p} className={edicao === p ? "ativo" : ""} onClick={() => { setEdicao(p); definirPreferenciaEdicao(p); }}>
              {p === "completa" ? "A mais completa" : "A mais recente"}
            </button>
          ))}
        </div>
        <p className="mudo pequeno">A mais completa prefere a que tem vídeos e mais material. Dá para trocar a edição de cada curso na página dele; os cursos que já estão na sua estante continuam na edição escolhida.</p>
      </section>

      <section className="painel">
        <h2>Seus dados</h2>
        <p>Tudo fica guardado <b>só neste aparelho</b>, no navegador (IndexedDB). Nada vai para servidor nenhum. Para levar seu progresso para outro aparelho, exporte um backup e importe lá.</p>
        {contagem && (
          <p className="mudo">{contagem.cursos} cursos na estante · {contagem.feitos} itens concluídos · {contagem.notas} anotações · {contagem.trechos} trechos
            {contagem.persistente ? " · armazenamento protegido ✓" : " · o navegador pode limpar estes dados se faltar espaço — faça backups"}</p>
        )}
        <div className="acoes">
          <button className="botao primario" onClick={baixar}><Icone nome="baixar" /> Exportar backup</button>
          <button className="botao" onClick={() => arq.current?.click()}><Icone nome="subir" /> Importar backup</button>
          <input ref={arq} type="file" accept="application/json,.json" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) restaurar(f, confirm("Substituir tudo pelo backup?\n\nOK = substituir · Cancelar = mesclar com o que já existe"));
            e.target.value = "";
          }} />
        </div>
        {msg && <p className="aviso">{msg}</p>}
      </section>

      {ehDesktop ? <PainelAtualizacao /> : (
        <section className="painel">
          <h2>App para computador</h2>
          <p className="mudo">Existe uma versão desktop (Linux, Windows e macOS) que se atualiza sozinha. <a href={PAGINA_RELEASES} target="_blank" rel="noreferrer">Baixar</a></p>
        </section>
      )}

      <section className="painel">
        <h2>Catálogo</h2>
        <p className="mudo">{ind ? `${ind.cat.edicoes.length} edições, gerado em ${new Date(ind.cat.gerado).toLocaleDateString("pt-BR")}.` : "…"} Os dados vêm da API pública do MIT Learn e são atualizados periodicamente.</p>
      </section>

      <section className="painel perigo">
        <h2>Zerar</h2>
        <button className="botao perigo" onClick={async () => {
          if (confirm("Apagar todo o progresso, anotações, trechos e trilhas deste aparelho? Não dá para desfazer.")) { await apagarTudo(); setMsg("Tudo apagado."); }
        }}><Icone nome="lixo" /> Apagar todos os dados</button>
      </section>

      <section className="painel">
        <h2>Sobre</h2>
        <p>O Studium é um projeto independente, sem vínculo com o MIT. Todo o conteúdo dos cursos pertence aos seus autores e é publicado pelo <a href="https://ocw.mit.edu" target="_blank" rel="noreferrer">MIT OpenCourseWare</a> sob licença <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>. Os vídeos tocam direto do YouTube do MIT OCW.</p>
      </section>
    </div>
  );
}

function PainelAtualizacao() {
  const e = useAtualizacao();
  const [versao, setVersao] = useState<string | null>(null);
  const [auto, setAuto] = useState(autoVerificar());
  useEffect(() => { versaoApp().then(setVersao); }, []);
  const ultima = Number(localStorage.getItem("ultimaVerificacao") || 0);
  return (
    <section className="painel">
      <h2>Atualizações</h2>
      <p>Você está na versão <b>{versao ?? "…"}</b>.{" "}
        {e.fase === "verificando" && "Procurando novidades…"}
        {e.fase === "em-dia" && "Está tudo em dia."}
        {e.fase === "disponivel" && <>A versão <b>{e.nova.versao}</b> já saiu.</>}
        {e.fase === "baixando" && "Baixando a nova versão…"}
        {e.fase === "erro" && <span className="mudo">Não consegui verificar ({e.msg}).</span>}
      </p>
      <div className="acoes">
        {e.fase === "disponivel" ? (
          <button className="botao primario" onClick={() => instalar(e.nova)}><Icone nome="baixar" /> {e.nova.pode_instalar ? "Atualizar e reiniciar" : "Baixar nova versão"}</button>
        ) : (
          <button className="botao" disabled={e.fase === "verificando" || e.fase === "baixando"} onClick={() => verificar()}><Icone nome="relogio" /> Verificar agora</button>
        )}
        <label className="chip">
          <input type="checkbox" style={{ display: "inline" }} checked={auto} onChange={(ev) => { setAuto(ev.target.checked); definirAutoVerificar(ev.target.checked); }} />
          Verificar sozinho ao abrir
        </label>
      </div>
      {ultima > 0 && <p className="mudo pequeno">Última verificação: {new Date(ultima).toLocaleString("pt-BR")}</p>}
      {localStorage.getItem("ultimoErroAtualizacao") && <p className="mudo pequeno">Última falha: {localStorage.getItem("ultimoErroAtualizacao")}</p>}
    </section>
  );
}
