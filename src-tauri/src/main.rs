// Tu Tempus para o desktop: uma janela só, ícone na bandeja, fechar esconde.
// As telas ficam dentro do executável (pasta web/) e todo o contato com a internet passa
// pelo Rust, e só para o servidor do Tu Tempus (veja capabilities/default.json).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    menu::{CheckMenuItemBuilder, MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    window::Color,
    AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const API: &str = "https://tutempus.onrender.com";
/// Único endereço alternativo aceito, para testar com a API rodando neste PC.
/// Só existe em build de desenvolvimento (a capability "local-dev" também fica de fora do app final).
#[cfg(debug_assertions)]
const API_LOCAL: &str = "http://127.0.0.1:8090";

// O token de login fica no Gerenciador de Credenciais do Windows, não em arquivo na pasta do app:
// um programa qualquer do usuário que copie a pasta do WebView2 não o encontra lá.
const COFRE_SERVICO: &str = "com.tutempus.app";
const COFRE_CONTA: &str = "sessao";

fn cofre() -> Option<keyring::Entry> {
    keyring::Entry::new(COFRE_SERVICO, COFRE_CONTA).ok()
}

#[tauri::command]
fn token_ler() -> Option<String> {
    cofre()?.get_password().ok().filter(|t| !t.is_empty())
}

/// `None` apaga o token do cofre (sair da conta, ou entrar sem "Lembrar de mim").
#[tauri::command]
fn token_gravar(token: Option<String>) -> Result<(), String> {
    let cofre = cofre().ok_or("cofre indisponível")?;
    match token {
        Some(t) if !t.is_empty() && t.len() <= 256 => cofre.set_password(&t).map_err(|e| e.to_string()),
        Some(_) => Err("token inválido".into()),
        None => match cofre.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(e.to_string()),
        },
    }
}

// --- Atualização automática -----------------------------------------------------------
// O endereço da atualização e a chave pública de assinatura ficam no tauri.conf.json (dentro do
// executável). A interface só pode pedir "verificar" e "instalar": ela não escolhe de onde baixar,
// e o Rust só instala um pacote cuja assinatura bata com a chave pública embutida.
use tauri_plugin_updater::UpdaterExt;

/// A atualização achada por `verificar_atualizacao`, guardada até o clique em "Atualizar".
struct AtualizacaoPendente(std::sync::Mutex<Option<tauri_plugin_updater::Update>>);

#[derive(serde::Serialize)]
struct InfoDaAtualizacao {
    versao: String,
    notas: Option<String>,
}

#[tauri::command]
async fn verificar_atualizacao(
    app: AppHandle,
    pendente: tauri::State<'_, AtualizacaoPendente>,
) -> Result<Option<InfoDaAtualizacao>, String> {
    let achada = app
        .updater()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?;
    let info = achada.as_ref().map(|u| InfoDaAtualizacao { versao: u.version.clone(), notas: u.body.clone() });
    *pendente.0.lock().map_err(|e| e.to_string())? = achada;
    Ok(info)
}

/// Baixa, confere a assinatura e instala. No Windows o instalador fecha o app e abre o novo.
#[tauri::command]
async fn instalar_atualizacao(pendente: tauri::State<'_, AtualizacaoPendente>) -> Result<(), String> {
    let update = pendente.0.lock().map_err(|e| e.to_string())?.take().ok_or("nenhuma atualização pendente")?;
    update.download_and_install(|_baixado, _total| {}, || {}).await.map_err(|e| e.to_string())
}

fn mostrar(app: &AppHandle) {
    if let Some(janela) = app.get_webview_window("main") {
        let _ = janela.show();
        let _ = janela.unminimize();
        let _ = janela.set_focus();
    }
}

fn endereco_da_api() -> &'static str {
    #[cfg(debug_assertions)]
    if std::env::var("TUTEMPUS_API").as_deref() == Ok(API_LOCAL) {
        return API_LOCAL;
    }
    API
}

/// Só as telas do próprio app: esquema `tauri`, ou `tauri.localhost` na porta padrão.
/// (Conferir só o nome deixaria passar `http://tauri.localhost:9999`, um servidor local qualquer.)
fn endereco_do_app(url: &tauri::Url) -> bool {
    url.scheme() == "tauri"
        || (url.host_str() == Some("tauri.localhost")
            && url.port().is_none()
            && matches!(url.scheme(), "http" | "https"))
}

fn main() {
    tauri::Builder::default()
        // Abrir de novo não cria outra janela: traz a que já existe.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| mostrar(app)))
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(AtualizacaoPendente(std::sync::Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            token_ler,
            token_gravar,
            verificar_atualizacao,
            instalar_atualizacao
        ])
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--oculto"]),
        ))
        .setup(|app| {
            let oculto = std::env::args().any(|a| a == "--oculto");
            let api = serde_json::to_string(endereco_da_api())?;

            let janela = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Tu Tempus")
                .inner_size(1180.0, 780.0)
                .min_inner_size(360.0, 520.0)
                .background_color(Color(18, 19, 23, 255))
                .visible(false)
                .initialization_script(format!("window.TUTEMPUS_API = {api};"))
                // A janela nunca sai das telas do app: qualquer outro endereço é recusado.
                .on_navigation(endereco_do_app)
                // E nenhuma janela nova (window.open): nada de abrir uma página de fora dentro do app.
                .on_new_window(|_url, _recursos| tauri::webview::NewWindowResponse::Deny)
                .build()?;
            if !oculto {
                janela.show()?;
            }

            // Iniciar com o Windows: ligado por padrão na primeira vez; depois vale a escolha da bandeja.
            // Quando já está ligado, regrava a entrada a cada abertura: o caminho do .exe muda se o app
            // é reinstalado ou movido, e uma entrada apontando para um arquivo que não existe falha calada.
            let auto = app.autolaunch();
            let marca = app.path().app_config_dir().ok().map(|p| p.join("inicio-configurado"));
            if marca.as_ref().is_some_and(|m| !m.exists()) {
                let _ = auto.enable();
                if let Some(m) = &marca {
                    if let Some(pasta) = m.parent() {
                        let _ = std::fs::create_dir_all(pasta);
                    }
                    let _ = std::fs::write(m, "1");
                }
            } else if auto.is_enabled().unwrap_or(false) {
                let _ = auto.enable();
            }

            // Bandeja: Abrir, Iniciar com o Windows, Sair.
            let abrir = MenuItemBuilder::with_id("abrir", "Abrir o Tu Tempus").build(app)?;
            let inicio = CheckMenuItemBuilder::with_id("inicio", "Iniciar com o Windows")
                .checked(app.autolaunch().is_enabled().unwrap_or(false))
                .build(app)?;
            let sair = MenuItemBuilder::with_id("sair", "Sair").build(app)?;
            let menu = MenuBuilder::new(app).items(&[&abrir, &inicio, &sair]).build()?;

            let marcado = inicio.clone();
            TrayIconBuilder::with_id("principal")
                .icon(app.default_window_icon().expect("sem ícone").clone())
                .tooltip("Tu Tempus")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, evento| match evento.id().as_ref() {
                    "abrir" => mostrar(app),
                    "inicio" => {
                        let auto = app.autolaunch();
                        if marcado.is_checked().unwrap_or(false) {
                            let _ = auto.enable();
                        } else {
                            let _ = auto.disable();
                        }
                    }
                    "sair" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|bandeja, evento| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = evento
                    {
                        mostrar(bandeja.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        // Fechar a janela só a esconde; o app continua na bandeja.
        .on_window_event(|janela, evento| {
            if let WindowEvent::CloseRequested { api, .. } = evento {
                api.prevent_close();
                let _ = janela.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Tu Tempus");
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn so_as_telas_do_app_passam_na_navegacao() {
        let ok = |u: &str| endereco_do_app(&u.parse().unwrap());
        assert!(ok("http://tauri.localhost/index.html"));
        assert!(ok("https://tauri.localhost/"));
        assert!(ok("tauri://localhost/"));
        assert!(!ok("http://tauri.localhost:9999/"));
        assert!(!ok("https://tutempus.onrender.com/"));
        assert!(!ok("http://127.0.0.1:8090/"));
        assert!(!ok("https://tauri.localhost.evil.com/"));
        assert!(!ok("file:///C:/Windows/win.ini"));
    }

    #[test]
    fn cofre_guarda_le_e_apaga() {
        // Conta de teste própria: não mexe no token de verdade.
        let e = keyring::Entry::new("com.tutempus.app.teste", "sessao-teste").unwrap();
        let _ = e.delete_credential();
        assert!(e.get_password().is_err());
        e.set_password("abc123").unwrap();
        assert_eq!(e.get_password().unwrap(), "abc123");
        e.delete_credential().unwrap();
        assert!(matches!(e.get_password(), Err(keyring::Error::NoEntry)));
    }
}
