//! Atualização automática: o app consulta o `latest.json` da última release
//! publicada no GitHub, confere a assinatura (chave em tauri.conf.json) e se
//! substitui. Funciona no instalador do Windows (NSIS), no .app do macOS e no
//! AppImage do Linux; o .deb é atualizado pelo gerenciador de pacotes, então ali
//! o app só oferece o link para baixar.

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

#[derive(Serialize)]
pub struct Novidade {
    versao: String,
    notas: Option<String>,
    data: Option<String>,
    /// false = esta instalação não se substitui sozinha (ex.: .deb)
    pode_instalar: bool,
}

fn autoatualizavel() -> bool {
    if cfg!(target_os = "linux") {
        std::env::var_os("APPIMAGE").is_some()
    } else {
        true
    }
}

#[tauri::command]
pub fn versao_app(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
pub async fn verificar_atualizacao(app: AppHandle) -> Result<Option<Novidade>, String> {
    let u = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    Ok(u.map(|u| Novidade {
        versao: u.version.clone(),
        notas: u.body.clone(),
        data: u.date.map(|d| d.to_string()),
        pode_instalar: autoatualizavel(),
    }))
}

/// Baixa, confere a assinatura, instala e reinicia. O progresso vai para a
/// interface como evento `atualizacao-progresso` (baixado, total).
#[tauri::command]
pub async fn instalar_atualizacao(app: AppHandle) -> Result<(), String> {
    let u = app
        .updater()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or("nenhuma atualização disponível")?;
    let mut baixado: u64 = 0;
    let ev = app.clone();
    u.download_and_install(
        move |pedaco, total| {
            baixado += pedaco as u64;
            let _ = ev.emit("atualizacao-progresso", (baixado, total));
        },
        || {},
    )
    .await
    .map_err(|e| e.to_string())?;
    // No Windows não chega aqui: o instalador fecha e reabre o app sozinho.
    app.restart();
}

/// `STUDIUM_AUTOTESTE_ATUALIZACAO=1`: verifica e instala sem perguntar, logando
/// no stderr. Serve para testar uma release de ponta a ponta.
pub fn autoteste(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        eprintln!("[autoteste] versão atual {}", app.package_info().version);
        match verificar_atualizacao(app.clone()).await {
            Ok(Some(n)) => {
                eprintln!("[autoteste] encontrada {} (pode instalar: {})", n.versao, n.pode_instalar);
                if n.pode_instalar {
                    if let Err(e) = instalar_atualizacao(app).await {
                        eprintln!("[autoteste] erro ao instalar: {e}");
                    }
                }
            }
            Ok(None) => eprintln!("[autoteste] nenhuma atualização"),
            Err(e) => eprintln!("[autoteste] erro: {e}"),
        }
    });
}
