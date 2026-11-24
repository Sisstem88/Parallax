use std::fs;

pub mod duckdb_engine;
use duckdb_engine::DuckDbState;

#[tauri::command]
fn read_workspace_file(file_path: String) -> Result<String, String> {
    fs::read_to_string(&file_path)
        .map_err(|e| format!("Failed to read file '{}': {}", file_path, e))
}

pub fn run() {
    let duckdb_state = DuckDbState::new();

    tauri::Builder::default()
        .manage(duckdb_state)
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            read_workspace_file,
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
        .run(tauri::generate_context!())
        .expect("error while running Parallax desktop application");
}
