//! Native layer of the DreamPulse tracker. Deliberately small: it reports facts (idle time, the
//! focused app, a screen image) and owns the tray. Every product rule lives in TypeScript
//! (`@dreampulse/core`), where it is tested and identical to the web app.

use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use std::io::Cursor;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};

const TRAY_ID: &str = "main";

/// Seconds since the last keyboard or mouse input anywhere on the system.
#[tauri::command]
fn idle_seconds() -> Result<u64, String> {
    user_idle::UserIdle::get_time()
        .map(|t| t.as_seconds())
        .map_err(|e| format!("{e:?}"))
}

#[derive(Serialize)]
struct ActiveWindow {
    app_name: String,
    title: String,
}

/// The focused application and its window title. Used for the app list and to skip private
/// windows. Titles never leave the device: only the app name is uploaded.
#[tauri::command]
fn active_window() -> Option<ActiveWindow> {
    active_win_pos_rs::get_active_window()
        .ok()
        .map(|w| ActiveWindow { app_name: w.app_name, title: w.title })
}

#[derive(Serialize)]
struct Capture {
    jpeg_base64: String,
    width: u32,
    height: u32,
    bytes: usize,
}

/// Captures the monitor under the cursor origin (the primary monitor on most setups),
/// scaled to at most `max_width` pixels wide, as JPEG.
#[tauri::command]
async fn capture_screen(max_width: u32, quality: u8) -> Result<Capture, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let monitors = xcap::Monitor::all().map_err(|e| e.to_string())?;
        let monitor = monitors
            .iter()
            .find(|m| m.is_primary().unwrap_or(false))
            .or_else(|| monitors.first())
            .ok_or("No monitor found")?;
        let shot = monitor.capture_image().map_err(|e| e.to_string())?;
        let (w, h) = (shot.width(), shot.height());
        let rgba = image::RgbaImage::from_raw(w, h, shot.into_raw()).ok_or("Bad image buffer")?;
        let mut img = image::DynamicImage::ImageRgba8(rgba);
        if w > max_width {
            let nh = (h as f64 * max_width as f64 / w as f64).round() as u32;
            img = img.resize_exact(max_width, nh.max(1), image::imageops::FilterType::Triangle);
        }
        let rgb = img.to_rgb8();
        let mut out = Cursor::new(Vec::new());
        let mut enc = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, quality.clamp(30, 95));
        enc.encode_image(&rgb).map_err(|e| e.to_string())?;
        let data = out.into_inner();
        Ok(Capture { bytes: data.len(), width: rgb.width(), height: rgb.height(), jpeg_base64: STANDARD.encode(&data) })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Keeps the tray tooltip in step with tracking, so tracking is always visible.
#[tauri::command]
fn set_tray_status(app: AppHandle, text: String) -> Result<(), String> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_tooltip(Some(text)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .invoke_handler(tauri::generate_handler![idle_seconds, active_window, capture_screen, set_tray_status])
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "Open DreamPulse", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit DreamPulse", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            let mut tray = TrayIconBuilder::with_id(TRAY_ID)
                .tooltip("DreamPulse · not clocked in")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main(app),
                    // The web view clocks out cleanly on its own "before quit" handler if it can.
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the window keeps the tracker running in the tray; quitting is explicit.
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running DreamPulse");
}
