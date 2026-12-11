pub mod duckdb_engine;
use duckdb_engine::DuckDbState;

fn write_startup_log(message: &str) {
    let base_dir = std::env::var_os("LOCALAPPDATA")
        .or_else(|| std::env::var_os("HOME"))
        .map(std::path::PathBuf::from);
    if let Some(dir) = base_dir {
        let log_dir = dir.join("Parallax");
        if std::fs::create_dir_all(&log_dir).is_ok() {
            let _ = std::fs::write(log_dir.join("startup.log"), message);
        }
    }
}

#[cfg(target_os = "windows")]
fn show_windows_error_dialog(title: &str, message: &str) {
    #[link(name = "user32")]
    extern "system" {
        fn MessageBoxW(
            hwnd: *mut core::ffi::c_void,
            lp_text: *const u16,
            lp_caption: *const u16,
            u_type: u32,
        ) -> i32;
    }

    const MB_ICONERROR: u32 = 0x0000_0010;
    let title_w: Vec<u16> = title.encode_utf16().chain(std::iter::once(0)).collect();
    let msg_w: Vec<u16> = message.encode_utf16().chain(std::iter::once(0)).collect();
    // SAFETY: title_w and msg_w are null-terminated UTF-16 buffers valid for the duration of the call.
    unsafe {
        MessageBoxW(std::ptr::null_mut(), msg_w.as_ptr(), title_w.as_ptr(), MB_ICONERROR);
    }
}

fn report_startup_failure(err: &dyn std::fmt::Display) -> ! {
    let detail = format!("Parallax failed to start:\n\n{err}");
    write_startup_log(&detail);
    #[cfg(target_os = "windows")]
    show_windows_error_dialog("Parallax — Startup Error", &detail);
    panic!("{detail}");
}

pub fn run() {
    let duckdb_state = DuckDbState::new();

    let result = tauri::Builder::default()
        .manage(duckdb_state)
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            duckdb_engine::duckdb_is_native,
            duckdb_engine::duckdb_get_stats,
            duckdb_engine::duckdb_query,
            duckdb_engine::duckdb_execute,
            duckdb_engine::duckdb_load_csv_file,
            duckdb_engine::duckdb_load_csv_text,
            duckdb_engine::duckdb_load_parquet_file,
            duckdb_engine::duckdb_load_json_text,
            duckdb_engine::duckdb_load_file_bytes,
            duckdb_engine::duckdb_get_table_columns,
        ])
        .run(tauri::generate_context!());

    if let Err(err) = result {
        report_startup_failure(&err);
    }
}
