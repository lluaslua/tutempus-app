fn main() {
    // Os únicos comandos que a interface pode chamar: o token de login no cofre do Windows e a atualização
    // (verificar e instalar, sem argumentos: a interface não escolhe de onde baixar).
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&["token_ler", "token_gravar", "verificar_atualizacao", "instalar_atualizacao"])),
    )
    .expect("falha ao gerar as permissões do Tauri");
}
