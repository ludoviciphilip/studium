# Novidades

## Próxima versão

- Botão "Legendas em português" embaixo de cada vídeo: liga a tradução automática das legendas do YouTube e fica ligado nas próximas aulas.
- Nas trilhas, as aulas que já têm áudio em português no YouTube ganham um aviso que explica como trocar a faixa.

## 0.1.8

- Trilhas de Matemática e de Física ganharam uma etapa zero de pré-cálculo: teste de nivelamento, aulas em português do Prof. Chico (Unicamp) e, na de Física, a revisão de vetores do MIT. Os links abrem no navegador e não contam no progresso.
- A trilha de Física agora inclui 18.01 e 18.02, na ordem em que a física precisa deles.

## 0.1.7

- Linux: o app ficou bem mais leve para digitar, rolar e clicar. O AppImage leva junto uma versão antiga do WebKitGTK, que desenha a página inteira na CPU, numa thread só. Agora, se o sistema tiver um webkit2gtk-4.1 compatível e os plugins de vídeo do GStreamer, o app usa o do sistema. Se faltar algo, continua com o que vem junto. Para forçar a cópia embutida: `STUDIUM_WEBKIT=embutido`.

## 0.1.6

- Edição mais completa por padrão: quando uma disciplina tem várias edições, o Studium abre a que tem vídeos e mais material, e não mais simplesmente a mais nova. Exemplo: o 8.02 abria a edição de 2019, que está vazia, e agora abre a de 2007, com 181 itens. Em Ajustes dá para voltar a preferir a mais recente, e na página de cada curso o seletor mostra quantos itens cada edição tem.
- App desktop: as trilhas e o catálogo novos agora aparecem. O cache do modo offline do webapp também rodava dentro do app e continuava mostrando a versão anterior depois de cada atualização. No app ele foi desligado e o cache antigo é apagado ao abrir.

## 0.1.5

- Trilhas novas: Engenharia da Computação, Ciência Política e Direito e Instituições.
- O app desktop passa a buscar o catálogo e as trilhas no site, então trilhas novas e a atualização semanal do catálogo chegam sem precisar de versão nova. Sem internet, ele usa a cópia que vem junto com o app.

## 0.1.4

- Linux: o app podia fechar sozinho ao abrir, se o tamanho de janela guardado da vez anterior tivesse ficado absurdo (acontece em alguns compositores Wayland). Agora o Linux só lembra se a janela estava maximizada ou em tela cheia. Nos outros sistemas, uma janela maior que o monitor volta ao tamanho padrão.

## 0.1.3

- Busca mais rápida: o campo do Explorar responde na hora enquanto você digita, e os resultados só são recalculados depois de uma pausa curta na digitação. Eles aparecem 48 por vez, com o botão "Mostrar mais".
- Linux: o app volta a usar a placa de vídeo para desenhar a interface. A aceleração estava desligada por precaução e deixava tudo mais lento, sobretudo em telas 4K. Se a janela abrir em branco no seu computador, veja a dica no README.

## 0.1.2

- Aulas na ordem certa: o Studium agora segue a ordem oficial de cada curso no site do OCW (o menu e as galerias de vídeo). Os cursos Scholar, como Álgebra Linear 18.06SC, Cálculo 18.01SC e Mecânica Clássica 8.01SC, deixaram de aparecer fora de ordem.
- Unidades: nos cursos organizados em unidades, a lista de aulas ganha cabeçalhos ("Unit I: Ax = b and the Four Subspaces").
- Material de cada sessão junto da aula: resumo, exercícios com solução e o vídeo de resolução de problemas aparecem na própria aula. O vídeo de recitação abre dentro do app.
- Vídeos repetidos foram fundidos. Se você tinha marcado progresso, anotação ou trecho na cópia que sumiu, ele é passado para a que ficou.
- Arquivos com nome de código ("MIT18_06SCF11_Ses1.1prob.pdf") ganharam nomes legíveis ("Sessão 1.1 · Exercícios"), e as soluções ficam presas ao enunciado certo.

## 0.1.1

- Primeira versão do app desktop, com atualização automática: o Studium avisa quando sai versão nova e se atualiza sozinho (Windows, macOS e AppImage no Linux). Em Ajustes dá para ver a versão e verificar na hora.
- Painel inicial: cartões de estatística e calendário de estudo não quebram mais em telas largas.
