// ZEARN floating desktop companion: a thin native shell. All intelligence stays in the ZEARN backend.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, LogicalSize, Manager, WebviewWindow};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_updater::UpdaterExt;
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{Arc, Mutex};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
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

/// Opens (or focuses) the full Ultron screen in its own window. It is the same page and code as the web
/// Ultron, bundled in the app. Only called after a deliberate click; it never opens by itself.
#[tauri::command]
async fn open_ultron(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("ultron") {
        let _ = w.unminimize();
        return w.set_focus().map_err(|e| e.to_string());
    }
    tauri::WebviewWindowBuilder::new(&app, "ultron", tauri::WebviewUrl::App("ultron.html".into()))
        .title("ZEARN Ultron")
        .inner_size(1000.0, 720.0)
        .min_inner_size(420.0, 520.0)
        .resizable(true)
        .decorations(true)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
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
            stop_all(&app); // Windows exits the app during install; do not leave helpers orphaned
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

// ── background helpers (phone helper, PC companion), run hidden ──────────
// Both are the same dependency-free Node code as `node scripts/phone-helper.mjs` / `node scripts/companion.mjs run`,
// bundled with the app so they update with it. They need Node on this PC. The phone helper's approvals (SMS, calls,
// install, shell...) arrive as lines on stdout and are shown as NATIVE Windows dialogs here, which the app's web
// content cannot click or script; the answer goes back on stdin and anything but an explicit "Approve" is a refusal.
// The PC companion asks for nothing here: its commands are approved in ZEARN itself.
#[derive(Default)]
struct ProcInner {
    child: Option<Child>,
    stdin: Option<Arc<Mutex<ChildStdin>>>,
    running: bool,
    log: Vec<String>,
}
#[derive(Clone, Default)]
struct ProcState(Arc<Mutex<ProcInner>>);
#[derive(Clone, Default)]
struct PhoneState(ProcState);
#[derive(Clone, Default)]
struct CompanionState(ProcState);

const APPROVAL_PREFIX: &str = "ZEARN_APPROVAL ";
const BACKEND: &str = "https://zearn-backend.onrender.com";

fn push_log(state: &ProcState, line: String) {
    if let Ok(mut inner) = state.0.lock() {
        let mut l = line;
        l.truncate(300);
        inner.log.push(l);
        if inner.log.len() > 100 {
            inner.log.remove(0);
        }
    }
}

fn stop_proc(state: &ProcState) {
    if let Ok(mut inner) = state.0.lock() {
        if let Some(mut child) = inner.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        inner.stdin = None;
        inner.running = false;
    }
}

fn stop_all(app: &tauri::AppHandle) {
    if let Some(st) = app.try_state::<PhoneState>() {
        stop_proc(&st.0);
    }
    if let Some(st) = app.try_state::<CompanionState>() {
        stop_proc(&st.0);
    }
}

fn clean_path(p: std::path::PathBuf) -> std::path::PathBuf {
    // Windows resource paths can carry a \\?\ prefix that some tools dislike.
    let s = p.to_string_lossy().to_string();
    std::path::PathBuf::from(s.strip_prefix(r"\\?\").unwrap_or(&s))
}

fn helper_command(app: &tauri::AppHandle, script: &str) -> Result<(Command, std::path::PathBuf), String> {
    let dir = clean_path(app.path().resource_dir().map_err(|e| e.to_string())?.join("helpers"));
    let path = dir.join("scripts").join(script);
    if !path.exists() {
        return Err("The helper files are missing from this install.".into());
    }
    let mut cmd = Command::new("node"); // fixed program: nothing from the UI chooses what runs
    cmd.arg(&path).current_dir(&dir);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: no console window
    }
    Ok((cmd, dir))
}

const NO_NODE: &str = "Node.js was not found. Install Node 20 or newer from nodejs.org, then try again.";

/// Starts a long-running helper hidden. `approvals` routes ZEARN_APPROVAL lines to native dialogs.
fn start_proc(app: &tauri::AppHandle, state: &ProcState, script: &str, args: &[&str], approvals: bool) -> Result<(), String> {
    {
        let inner = state.0.lock().map_err(|e| e.to_string())?;
        if inner.running {
            return Ok(());
        }
    }
    let (mut cmd, _dir) = helper_command(app, script)?;
    cmd.args(args).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    if approvals {
        cmd.env("ZEARN_PHONE_CONFIRM", "stdio");
    }
    let mut child = cmd.spawn().map_err(|_| NO_NODE.to_string())?;
    let stdin = Arc::new(Mutex::new(child.stdin.take().ok_or("no stdin")?));
    let stdout = child.stdout.take().ok_or("no stdout")?;
    let stderr = child.stderr.take().ok_or("no stderr")?;
    {
        let mut inner = state.0.lock().map_err(|e| e.to_string())?;
        inner.child = Some(child);
        inner.stdin = Some(stdin.clone());
        inner.running = true;
        inner.log.clear();
    }
    let st = state.clone();
    let st_err = state.clone();
    std::thread::spawn(move || {
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            push_log(&st_err, format!("error: {line}"));
        }
    });
    let app2 = app.clone();
    std::thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if approvals {
                if let Some(rest) = line.strip_prefix(APPROVAL_PREFIX) {
                    let Ok(v) = serde_json::from_str::<serde_json::Value>(rest) else { continue };
                    let Some(id) = v.get("id").and_then(|x| x.as_u64()) else { continue };
                    let desc = v.get("description").and_then(|x| x.as_str()).unwrap_or("(no description)").to_string();
                    let stdin = stdin.clone();
                    app2.dialog()
                        .message(format!("{desc}\n\nOnly approve this if you asked ZEARN to do it just now."))
                        .title("ZEARN: approval needed")
                        .kind(MessageDialogKind::Warning)
                        .buttons(MessageDialogButtons::OkCancelCustom("Approve".into(), "Refuse".into()))
                        .show(move |approved| {
                            if let Ok(mut w) = stdin.lock() {
                                let _ = writeln!(w, "{}", serde_json::json!({ "id": id, "approved": approved }));
                                let _ = w.flush();
                            }
                        });
                    continue;
                }
            }
            push_log(&st, line);
        }
        if let Ok(mut inner) = st.0.lock() {
            inner.running = false;
            inner.stdin = None;
            inner.log.push("Stopped.".into());
        }
    });
    Ok(())
}

fn proc_status(state: &ProcState) -> serde_json::Value {
    match state.0.lock() {
        Ok(inner) => {
            let tail: Vec<String> = inner.log.iter().rev().take(6).rev().cloned().collect();
            serde_json::json!({ "running": inner.running, "tail": tail })
        }
        Err(_) => serde_json::json!({ "running": false, "tail": [] }),
    }
}

#[tauri::command]
fn phone_start(app: tauri::AppHandle, state: tauri::State<PhoneState>) -> Result<(), String> {
    start_proc(&app, &state.0, "phone-helper.mjs", &[], true)
}
#[tauri::command]
fn phone_stop(state: tauri::State<PhoneState>) {
    stop_proc(&state.0);
}
#[tauri::command]
fn phone_status(state: tauri::State<PhoneState>) -> serde_json::Value {
    proc_status(&state.0)
}

#[tauri::command]
fn companion_start(app: tauri::AppHandle, state: tauri::State<CompanionState>) -> Result<(), String> {
    start_proc(&app, &state.0, "companion.mjs", &["run"], false)
}
#[tauri::command]
fn companion_stop(state: tauri::State<CompanionState>) {
    stop_proc(&state.0);
}
#[tauri::command]
fn companion_status(state: tauri::State<CompanionState>) -> serde_json::Value {
    proc_status(&state.0)
}

/// One-time pairing with the code from ZEARN's Devices page. The code is validated; the server address is fixed.
#[tauri::command]
async fn companion_pair(app: tauri::AppHandle, code: String) -> Result<String, String> {
    let code = code.trim().to_string();
    if code.len() < 4 || code.len() > 24 || !code.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
        return Err("That does not look like a pairing code.".into());
    }
    let (mut cmd, _dir) = helper_command(&app, "companion.mjs")?;
    cmd.args(["pair", BACKEND, code.as_str(), "ZEARN Companion (Windows)"]);
    let out = tauri::async_runtime::spawn_blocking(move || cmd.output())
        .await
        .map_err(|e| e.to_string())?
        .map_err(|_| NO_NODE.to_string())?;
    let mut text = String::from_utf8_lossy(&out.stdout).to_string();
    text.push_str(&String::from_utf8_lossy(&out.stderr));
    text.truncate(400);
    if out.status.success() { Ok(text) } else { Err(text) }
}

fn main() {
    tauri::Builder::default()
        // Must be first. zearn://open (from the web app's "Floating companion") focuses the running app instead of starting a second one.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .manage(PhoneState::default())
        .manage(CompanionState::default())
        .plugin(tauri_plugin_dialog::init())
        // Remember only the position (size is controlled by the mode), across monitors.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::POSITION)
                .build(),
        )
        // Opt-in only: nothing is registered until the user turns "Start with Windows" on.
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .invoke_handler(tauri::generate_handler![open_ultron, set_mode, move_window, set_always_on_top, focus_window, check_update, phone_start, phone_stop, phone_status, companion_start, companion_stop, companion_status, companion_pair, secret_get, secret_set, secret_clear, quit])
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
        .build(tauri::generate_context!())
        .expect("error while building ZEARN companion")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                stop_all(app);
            }
        });
}
