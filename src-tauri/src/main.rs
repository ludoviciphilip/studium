// Sem janela de console no Windows em release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod atualizacao;

use tauri::{WebviewUrl, WebviewWindowBuilder};

/// Porta FIXA do servidor local. O IndexedDB (progresso, notas…) é guardado por
/// origem (http://localhost:PORTA): mudar a porta = começar com a estante vazia.
const PORTA: u16 = 47813;

fn main() {
    // WebKitGTK + driver NVIDIA proprietário costuma abrir janela em branco com o
    // renderizador DMABUF. Desligar é inofensivo nas outras GPUs.
    #[cfg(target_os = "linux")]
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        // SAFETY: ainda não há outras threads neste ponto.
        unsafe { std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1") };
    }

    let mut app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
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
        if std::env::var_os("STUDIUM_AUTOTESTE_ATUALIZACAO").is_some() {
            atualizacao::autoteste(app.handle().clone());
        }
        Ok(())
    })
    .run(tauri::generate_context!())
    .expect("erro ao abrir o Studium");
}
