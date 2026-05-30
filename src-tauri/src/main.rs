// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod db;
mod iot;

use iot::toggle_iot_relay;

fn main() {
    // Inisialisasi SQLite Database pada saat startup kasir desktop
    println!("[STARTUP] Initializing CueMaster POS local database...");
    if let Err(e) = db::init_db() {
        eprintln!("[CRITICAL] Failed to initialize SQLite database: {:?}", e);
    } else {
        println!("[STARTUP] SQLite Database is ready for billing transactions.");
    }

    // Bangun dan jalankan siklus hidup Tauri Desktop
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![toggle_iot_relay])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
