use std::fs;

#[tauri::command]
fn read_workspace_file(file_path: String) -> Result<String, String> {
    fs::read_to_string(&file_path)
        .map_err(|e| format!("Failed to read file '{}': {}", file_path, e))
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            read_workspace_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Parallax desktop application");
}
