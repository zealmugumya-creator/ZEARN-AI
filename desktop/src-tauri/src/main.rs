// ZEARN floating desktop companion: a thin native shell. All intelligence stays in the ZEARN backend.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, LogicalSize, Manager, WebviewWindow};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_updater::UpdaterExt;
use tauri_plugin_window_state::{StateFlags, WindowExt};

/// Window sizes (logical pixels) for the three presentation modes.
fn size_for(mode: &str) -> Option<LogicalSize<f64>> {
    match mode {
        "orb" => Some(LogicalSize::new(96.0, 96.0)),
        "avatar" => Some(LogicalSize::new(220.0, 330.0)),
        "expanded" => Some(LogicalSize::new(380.0, 650.0)),
        _ => None,
    }
}

#[tauri::command]
fn set_mode(window: WebviewWindow, mode: String) -> Result<(), String> {
    let size = size_for(&mode).ok_or_else(|| format!("unknown mode: {mode}"))?;
    window.set_size(size).map_err(|e| e.to_string())
}

/// Move the window (logical pixels). Used to keep the expanded panel inside the screen's work area, clear of the taskbar.
#[tauri::command]
fn move_window(window: WebviewWindow, x: f64, y: f64) -> Result<(), String> {
    window
        .set_position(tauri::LogicalPosition::new(x, y))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_always_on_top(window: WebviewWindow, on: bool) -> Result<(), String> {
    window.set_always_on_top(on).map_err(|e| e.to_string())
}

/// Give the window keyboard focus. Called only after a deliberate user click, never when ZEARN speaks or animates.
#[tauri::command]
fn focus_window(window: WebviewWindow) -> Result<(), String> {
    window.set_focus().map_err(|e| e.to_string())
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.exit(0);
}

/// Checks the signed update feed. With `install` true it downloads, verifies the signature and installs;
/// Windows then restarts the app. Does nothing until an updater key is configured.
#[tauri::command]
async fn check_update(app: tauri::AppHandle, install: bool) -> Result<serde_json::Value, String> {
    if !app.config().plugins.0.contains_key("updater") {
        return Ok(serde_json::json!({ "status": "not_configured" }));
    }
    let updater = app.updater().map_err(|e| e.to_string())?;
    match updater.check().await.map_err(|e| e.to_string())? {
        None => Ok(serde_json::json!({ "status": "up_to_date", "current": app.package_info().version.to_string() })),
        Some(update) => {
            let version = update.version.clone();
            if !install {
                return Ok(serde_json::json!({ "status": "available", "version": version }));
            }
            update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
            Ok(serde_json::json!({ "status": "installed", "version": version }))
        }
    }
}

// The session token lives in Windows Credential Manager, never in a file or localStorage.
const SECRET_SERVICE: &str = "app.zearn.companion";
const SECRET_USER: &str = "session-token";

#[tauri::command]
fn secret_get() -> Option<String> {
    keyring::Entry::new(SECRET_SERVICE, SECRET_USER).ok()?.get_password().ok()
}

#[tauri::command]
fn secret_set(value: String) -> Result<(), String> {
    keyring::Entry::new(SECRET_SERVICE, SECRET_USER)
        .map_err(|e| e.to_string())?
        .set_password(&value)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn secret_clear() -> Result<(), String> {
    match keyring::Entry::new(SECRET_SERVICE, SECRET_USER).map_err(|e| e.to_string())?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

fn main() {
    tauri::Builder::default()
        // Remember only the position (size is controlled by the mode), across monitors.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::POSITION)
                .build(),
        )
        // Opt-in only: nothing is registered until the user turns "Start with Windows" on.
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .invoke_handler(tauri::generate_handler![set_mode, move_window, set_always_on_top, focus_window, check_update, secret_get, secret_set, secret_clear, quit])
        .setup(|app| {
            // The updater needs its public key in tauri.conf.json; without it the app simply never self-updates.
            if app.config().plugins.0.contains_key("updater") {
                app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
            }
            let show = MenuItem::with_id(app, "show", "Show ZEARN", true, None::<&str>)?;
            let orb = MenuItem::with_id(app, "orb", "Minimise to orb", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit ZEARN", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &orb, &quit_item])?;
            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("ZEARN")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            if let Some(s) = size_for("avatar") {
                                let _ = w.set_size(s);
                            }
                            let _ = w.emit("zearn-mode", "avatar");
                        }
                    }
                    "orb" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            if let Some(s) = size_for("orb") {
                                let _ = w.set_size(s);
                            }
                            let _ = w.emit("zearn-mode", "orb");
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.restore_state(StateFlags::POSITION);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running ZEARN companion");
}
