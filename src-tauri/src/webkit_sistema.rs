//! AppImage no Linux: trocar o WebKitGTK embutido pelo do sistema.
//!
//! O AppImage é montado no Ubuntu 22.04 do CI e leva junto o WebKitGTK de lá,
//! antigo e sem o compositor com threads: em distros atuais a página inteira é
//! redesenhada numa thread só, na CPU, e digitar em qualquer campo fica lento
//! (pior em telas 4K). Se o sistema tem um webkit2gtk-4.1 que resolve todos os
//! símbolos do binário, o app se reexecuta com as bibliotecas do sistema e um
//! ambiente GTK/GStreamer limpo. Senão, segue com o embutido, como antes.
//!
//! Forçar o embutido: `STUDIUM_WEBKIT=embutido ./Studium.AppImage`.
//! Mesma solução do VetroBI (lá como hook do AppRun).

use std::ffi::OsString;
use std::os::unix::process::CommandExt;
use std::path::Path;
use std::process::Command;

const MARCA: &str = "STUDIUM_WEBKIT";

/// Variáveis que os hooks do AppRun (gtk e gstreamer) apontam para dentro do
/// AppImage. Com as bibliotecas do sistema elas misturariam versões.
const LIMPAR: &[&str] = &[
    "LD_PRELOAD",
    "GTK_PATH",
    "GTK_EXE_PREFIX",
    "GTK_DATA_PREFIX",
    "GTK_THEME",
    "GTK_IM_MODULE_FILE",
    "GDK_PIXBUF_MODULE_FILE",
    "GIO_MODULE_DIR",
    "GSETTINGS_SCHEMA_DIR",
    "GI_TYPELIB_PATH",
    "GST_PLUGIN_SYSTEM_PATH",
    "GST_PLUGIN_SYSTEM_PATH_1_0",
    "GST_PLUGIN_PATH",
    "GST_PLUGIN_PATH_1_0",
    "GST_PLUGIN_SCANNER",
    "GST_PLUGIN_SCANNER_1_0",
    "GST_PTP_HELPER",
    "GST_PTP_HELPER_1_0",
    "GST_REGISTRY_REUSE_PLUGIN_SCANNER",
];

/// Chamado no começo do `main`, antes de qualquer GTK. Só volta se ficar com o
/// WebKit embutido; no caso do sistema, o processo é substituído (exec).
pub fn usar_se_compativel() {
    if std::env::var_os("APPIMAGE").is_none() || std::env::var_os(MARCA).is_some() {
        return;
    }
    if let Some(lib) = lib_do_sistema() {
        let Ok(exe) = std::env::current_exe() else { return };
        let appdir = std::env::var("APPDIR").unwrap_or_default();
        if compativel(&exe, lib, &appdir) {
            let mut cmd = Command::new(&exe);
            cmd.args(std::env::args_os().skip(1))
                .env("LD_LIBRARY_PATH", lib)
                .env(MARCA, format!("sistema:{lib}"));
            for v in LIMPAR {
                cmd.env_remove(v);
            }
            if let Some(x) = sem_appdir(std::env::var_os("XDG_DATA_DIRS"), &appdir) {
                cmd.env("XDG_DATA_DIRS", x);
            }
            let erro = cmd.exec(); // só retorna se falhar
            eprintln!("studium: não consegui usar o WebKitGTK do sistema ({erro}); usando o embutido");
        }
    }
    // SAFETY: chamado no começo do main, antes de qualquer outra thread existir.
    unsafe { std::env::set_var(MARCA, "embutido") };
}

fn lib_do_sistema() -> Option<&'static str> {
    let lib = ["/usr/lib", "/usr/lib/x86_64-linux-gnu", "/usr/lib64"]
        .into_iter()
        .find(|d| Path::new(d).join("libwebkit2gtk-4.1.so.0").exists())?;
    let processo = [
        "/usr/lib/webkit2gtk-4.1",
        "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1",
        "/usr/lib64/webkit2gtk-4.1",
        "/usr/libexec/webkit2gtk-4.1",
    ]
    .into_iter()
    .any(|d| Path::new(d).join("WebKitWebProcess").exists());
    // Os vídeos dependem do GStreamer: sem os plugins de vídeo no sistema, o
    // embutido (que traz os seus) é a escolha segura.
    let gst = Path::new(lib).join("gstreamer-1.0");
    let video = gst.join("libgstlibav.so").exists() && gst.join("libgstisomp4.so").exists();
    (processo && video).then_some(lib)
}

/// Todas as dependências e símbolos do binário precisam resolver no sistema,
/// sem nenhuma biblioteca vindo de dentro do AppImage.
fn compativel(exe: &Path, lib: &str, appdir: &str) -> bool {
    let Ok(saida) = Command::new("ldd")
        .arg("-r")
        .arg(exe)
        .env("LD_LIBRARY_PATH", lib)
        .env_remove("LD_PRELOAD")
        .output()
    else {
        return false;
    };
    let txt = format!("{}{}", String::from_utf8_lossy(&saida.stdout), String::from_utf8_lossy(&saida.stderr));
    saida.status.success()
        && txt.contains("libwebkit2gtk-4.1")
        && !txt.contains("not found")
        && !txt.contains("undefined symbol")
        && (appdir.is_empty() || !txt.contains(appdir))
}

fn sem_appdir(atual: Option<OsString>, appdir: &str) -> Option<String> {
    let atual = atual?.into_string().ok()?;
    if appdir.is_empty() {
        return None;
    }
    let partes: Vec<&str> = atual.split(':').filter(|p| !p.is_empty() && !p.starts_with(appdir)).collect();
    Some(if partes.is_empty() { "/usr/local/share:/usr/share".into() } else { partes.join(":") })
}
