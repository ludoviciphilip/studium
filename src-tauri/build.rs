fn main() {
    // Os comandos do app precisam de permissão explícita: a página é servida por
    // http://localhost (origem "remota" para o Tauri), não por tauri://.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "versao_app",
            "verificar_atualizacao",
            "instalar_atualizacao",
        ]),
    ))
    .expect("falha no tauri-build");
}
