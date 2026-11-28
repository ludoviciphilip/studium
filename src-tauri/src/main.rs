// Sem janela de console no Windows em release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod atualizacao;
#[cfg(target_os = "linux")]
mod webkit_sistema;

use tauri::{LogicalSize, Manager, Size, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_window_state::StateFlags;

/// Porta FIXA do servidor local. O IndexedDB (progresso, notas…) é guardado por
/// origem (http://localhost:PORTA): mudar a porta = começar com a estante vazia.
const PORTA: u16 = 47813;

/// O que o app lembra da janela entre aberturas. No Linux, só maximizada/tela
/// cheia: no Wayland a posição não existe para o app, e o compositor já chegou a
/// reportar tamanhos absurdos (28960×32640) que, restaurados, derrubavam o GTK
/// (não consegue alocar o buffer da janela e dá SIGSEGV).
fn flags_janela() -> StateFlags {
    if cfg!(target_os = "linux") {
        StateFlags::MAXIMIZED | StateFlags::FULLSCREEN | StateFlags::VISIBLE | StateFlags::DECORATIONS
    } else {
        StateFlags::all()
    }
}

/// Rede de segurança para os outros sistemas: janela restaurada maior que o
/// monitor volta ao tamanho padrão.
fn corrigir_tamanho_absurdo(app: &tauri::AppHandle) {
    let Some(janela) = app.get_webview_window("main") else { return };
    let (Ok(tam), Ok(Some(monitor))) = (janela.outer_size(), janela.current_monitor()) else { return };
    let m = monitor.size();
    if tam.width > m.width.saturating_mul(2) || tam.height > m.height.saturating_mul(2) {
        let _ = janela.set_size(Size::Logical(LogicalSize::new(1360.0, 880.0)));
        let _ = janela.center();
    }
}

fn main() {
    #[cfg(target_os = "linux")]
    webkit_sistema::usar_se_compativel();

    // Linux: o renderizador DMABUF do WebKitGTK fica LIGADO (é o caminho com GPU;
    // desligá-lo deixava a interface lenta, p. ex. ao digitar na busca). Se em
    // alguma máquina a janela abrir em branco, rode com
    // WEBKIT_DISABLE_DMABUF_RENDERER=1 — o WebKit respeita a variável sozinho.

    let mut app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::default().with_state_flags(flags_janela()).build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            atualizacao::versao_app,
            atualizacao::verificar_atualizacao,
            atualizacao::instalar_atualizacao
        ]);

    // Em release o app é servido por http://localhost em vez de tauri://: o player
    // do YouTube recusa tocar (erro 153) quando a página não tem uma origem http.
    if !cfg!(debug_assertions) {
        app = app.plugin(tauri_plugin_localhost::Builder::new(PORTA).build());
    }

    app.setup(|app| {
        let url = if cfg!(debug_assertions) {
            WebviewUrl::App("index.html".into())
        } else {
            WebviewUrl::External(format!("http://localhost:{PORTA}").parse().expect("url local"))
        };
        WebviewWindowBuilder::new(app, "main", url)
            .title("Studium")
            .inner_size(1360.0, 880.0)
            .min_inner_size(420.0, 600.0)
            .build()?;
        corrigir_tamanho_absurdo(app.handle());
        if std::env::var_os("STUDIUM_AUTOTESTE_ATUALIZACAO").is_some() {
            atualizacao::autoteste(app.handle().clone());
        }
        Ok(())
    })
    .run(tauri::generate_context!())
    .expect("erro ao abrir o Studium");
}
