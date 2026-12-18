fn main() {
    // Os únicos comandos que a interface pode chamar: guardar e ler o token de login no cofre do Windows.
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&["token_ler", "token_gravar"])),
    )
    .expect("falha ao gerar as permissões do Tauri");
}
