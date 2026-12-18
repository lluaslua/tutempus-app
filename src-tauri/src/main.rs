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
const API_LOCAL: &str = "http://127.0.0.1:8090";

fn mostrar(app: &AppHandle) {
    if let Some(janela) = app.get_webview_window("main") {
        let _ = janela.show();
        let _ = janela.unminimize();
        let _ = janela.set_focus();
    }
}

fn endereco_da_api() -> &'static str {
    match std::env::var("TUTEMPUS_API").as_deref() {
        Ok(v) if v == API_LOCAL => API_LOCAL,
        _ => API,
    }
}

fn main() {
    tauri::Builder::default()
        // Abrir de novo não cria outra janela: traz a que já existe.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| mostrar(app)))
        .plugin(tauri_plugin_http::init())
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
                .on_navigation(|url| {
                    url.scheme() == "tauri" || url.host_str() == Some("tauri.localhost")
                })
                .build()?;
            if !oculto {
                janela.show()?;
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
