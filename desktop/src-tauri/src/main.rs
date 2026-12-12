// ZEARN floating desktop companion: a thin native shell. All intelligence stays in the ZEARN backend.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, LogicalSize, Manager, WebviewWindow};
use tauri_plugin_autostart::MacosLauncher;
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
        .invoke_handler(tauri::generate_handler![set_mode, move_window, set_always_on_top, focus_window, quit])
        .setup(|app| {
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
