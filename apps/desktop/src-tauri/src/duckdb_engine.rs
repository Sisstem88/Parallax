use std::sync::Mutex;
use std::time::Instant;
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;
use duckdb::{Connection, types::ValueRef};

pub struct DuckDbState {
    pub conn: Mutex<Option<Connection>>,
}

impl DuckDbState {
    pub fn new() -> Self {
        let conn = Connection::open_in_memory().ok();
        Self {
            conn: Mutex::new(conn),
        }
    }

    pub fn query(&self, sql: &str) -> Result<NativeQueryResult, String> {
        let start = Instant::now();
        let guard = self.conn.lock().map_err(|e| e.to_string())?;
        let conn = guard.as_ref().ok_or_else(|| "DuckDB connection is not initialized".to_string())?;

        let mut stmt = conn.prepare(sql).map_err(|e| e.to_string())?;
        let mut rows_iter = stmt.query([]).map_err(|e| e.to_string())?;
        let col_names = rows_iter.as_ref().map(|s| s.column_names()).unwrap_or_default();
        let col_count = col_names.len();
        let mut result_rows = Vec::new();

        while let Some(row) = rows_iter.next().map_err(|e| e.to_string())? {
            let mut map = serde_json::Map::with_capacity(col_count);
            for (idx, col_name) in col_names.iter().enumerate() {
                let val_ref = row.get_ref(idx).map_err(|e| e.to_string())?;
                let json_val = value_ref_to_json(val_ref);
                map.insert(col_name.clone(), json_val);
            }
            result_rows.push(map);
        }

        let latency_ms = (start.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0;
        let row_count = result_rows.len();

        let columns = col_names.into_iter().map(|name| ColumnMeta {
            name,
            data_type: "VARCHAR".to_string(),
        }).collect();

        Ok(NativeQueryResult {
            rows: result_rows,
            columns,
            row_count,
            latency_ms,
        })
    }

    pub fn execute(&self, sql: &str) -> Result<NativeExecuteResult, String> {
        let start = Instant::now();
        let guard = self.conn.lock().map_err(|e| e.to_string())?;
        let conn = guard.as_ref().ok_or_else(|| "DuckDB connection is not initialized".to_string())?;

        let rows_affected = conn.execute(sql, []).map_err(|e| e.to_string())?;
        let latency_ms = (start.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0;

        Ok(NativeExecuteResult {
            rows_affected,
            latency_ms,
        })
    }

    pub fn get_stats(&self) -> Result<EngineStats, String> {
        let guard = self.conn.lock().map_err(|e| e.to_string())?;
        let conn = guard.as_ref().ok_or_else(|| "DuckDB connection is not initialized".to_string())?;

        let version: String = conn
            .query_row("SELECT version();", [], |row| row.get(0))
            .unwrap_or_else(|_| "unknown".to_string());

        let threads: usize = conn
            .query_row("SELECT current_setting('threads');", [], |row| {
                let s: String = row.get(0)?;
                Ok(s.parse::<usize>().unwrap_or(4))
            })
            .unwrap_or(4);

        let memory_limit: String = conn
            .query_row("SELECT current_setting('max_memory');", [], |row| row.get(0))
            .unwrap_or_else(|_| "unlimited".to_string());

        Ok(EngineStats {
            engine_type: "DuckDB Native 64-bit Rust (Multi-Threaded)".to_string(),
            duckdb_version: version,
            is_64bit: true,
            num_threads: threads,
            memory_limit,
        })
    }

    pub fn load_csv_file(&self, table_name: &str, file_path: &str) -> Result<NativeQueryResult, String> {
        let escaped_path = file_path.replace('\'', "''");
        let safe_table = table_name.replace('"', "\"\"");
        let sql = format!(
            "CREATE OR REPLACE TABLE \"{}\" AS SELECT * FROM read_csv_auto('{}');",
            safe_table,
            escaped_path
        );
        let _ = self.execute(&sql)?;
        self.query(&format!("SELECT * FROM \"{}\" LIMIT 100;", safe_table))
    }

    pub fn load_csv_text(&self, table_name: &str, csv_content: &str) -> Result<NativeQueryResult, String> {
        let temp_dir = std::env::temp_dir();
        let safe_prefix: String = table_name
            .chars()
            .map(|c| if c.is_alphanumeric() || c == '_' { c } else { '_' })
            .collect();
        let ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        let temp_file = temp_dir.join(format!("parallax_{}_{}.csv", safe_prefix, ts));
        std::fs::write(&temp_file, csv_content).map_err(|e| e.to_string())?;

        let res = self.load_csv_file(table_name, &temp_file.to_string_lossy());
        let _ = std::fs::remove_file(temp_file);
        res
    }

    pub fn load_parquet_file(&self, table_name: &str, file_path: &str) -> Result<NativeQueryResult, String> {
        let escaped_path = file_path.replace('\'', "''");
        let safe_table = table_name.replace('"', "\"\"");
        let sql = format!(
            "CREATE OR REPLACE TABLE \"{}\" AS SELECT * FROM read_parquet('{}');",
            safe_table,
            escaped_path
        );
        let _ = self.execute(&sql)?;
        self.query(&format!("SELECT * FROM \"{}\" LIMIT 100;", safe_table))
    }

    pub fn load_json_text(&self, table_name: &str, json_content: &str) -> Result<NativeQueryResult, String> {
        let temp_dir = std::env::temp_dir();
        let safe_prefix: String = table_name
            .chars()
            .map(|c| if c.is_alphanumeric() || c == '_' { c } else { '_' })
            .collect();
        let ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        let temp_file = temp_dir.join(format!("parallax_{}_{}.json", safe_prefix, ts));
        std::fs::write(&temp_file, json_content).map_err(|e| e.to_string())?;

        let escaped_path = temp_file.to_string_lossy().replace('\'', "''");
        let safe_table = table_name.replace('"', "\"\"");
        
        // Attempt 1: load with ignore_errors and generous object size
        let sql = format!(
            "CREATE OR REPLACE TABLE \"{}\" AS SELECT * FROM read_json_auto('{}', ignore_errors=true, maximum_object_size=134217728);",
            safe_table,
            escaped_path
        );
        let exec_result = self.execute(&sql);
        
        let final_result = match exec_result {
            Ok(_) => self.query(&format!("SELECT * FROM \"{}\" LIMIT 100;", safe_table)),
            Err(e) => {
                // Fallback attempt: standard read_json_auto
                let fallback_sql = format!(
                    "CREATE OR REPLACE TABLE \"{}\" AS SELECT * FROM read_json_auto('{}');",
                    safe_table,
                    escaped_path
                );
                match self.execute(&fallback_sql) {
                    Ok(_) => self.query(&format!("SELECT * FROM \"{}\" LIMIT 100;", safe_table)),
                    Err(_) => Err(e),
                }
            }
        };

        let _ = std::fs::remove_file(temp_file);
        final_result
    }

    pub fn load_file_bytes(&self, file_name: &str, bytes: &[u8]) -> Result<String, String> {
        let temp_dir = std::env::temp_dir();
        let safe_name = file_name.replace(|c: char| !c.is_alphanumeric() && c != '.' && c != '_', "_");
        let temp_file = temp_dir.join(format!(
            "parallax_bin_{}_{}",
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis(),
            safe_name
        ));
        std::fs::write(&temp_file, bytes).map_err(|e| e.to_string())?;
        Ok(temp_file.to_string_lossy().to_string())
    }

    pub fn get_table_columns(&self, table_name: &str) -> Result<Vec<TableColumnInfo>, String> {
        let safe_table = table_name.replace('"', "\"\"");
        let sql = format!("PRAGMA table_info(\"{}\");", safe_table);
        let guard = self.conn.lock().map_err(|e| e.to_string())?;
        let conn = guard.as_ref().ok_or_else(|| "DuckDB connection is not initialized".to_string())?;

        let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
        let mut rows_iter = stmt.query([]).map_err(|e| e.to_string())?;
        let mut list = Vec::new();

        while let Some(row) = rows_iter.next().map_err(|e| e.to_string())? {
            let cid: i32 = row.get(0).unwrap_or(0);
            let name: String = row.get(1).unwrap_or_default();
            let r#type: String = row.get(2).unwrap_or_default();
            let notnull: bool = row.get(3).unwrap_or(false);
            let dflt_value: Option<String> = row.get(4).ok();
            let pk: bool = row.get(5).unwrap_or(false);

            list.push(TableColumnInfo {
                cid,
                name,
                r#type,
                notnull,
                dflt_value,
                pk,
            });
        }

        Ok(list)
    }
}

impl Default for DuckDbState {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ColumnMeta {
    pub name: String,
    pub data_type: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct NativeQueryResult {
    pub rows: Vec<serde_json::Map<String, JsonValue>>,
    pub columns: Vec<ColumnMeta>,
    pub row_count: usize,
    pub latency_ms: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct NativeExecuteResult {
    pub rows_affected: usize,
    pub latency_ms: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TableColumnInfo {
    pub cid: i32,
    pub name: String,
    pub r#type: String,
    pub notnull: bool,
    pub dflt_value: Option<String>,
    pub pk: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct EngineStats {
    pub engine_type: String,
    pub duckdb_version: String,
    pub is_64bit: bool,
    pub num_threads: usize,
    pub memory_limit: String,
}

fn value_ref_to_json(val: ValueRef) -> JsonValue {
    match val {
        ValueRef::Null => JsonValue::Null,
        ValueRef::Boolean(b) => JsonValue::Bool(b),
        ValueRef::TinyInt(i) => JsonValue::Number(serde_json::Number::from(i)),
        ValueRef::SmallInt(i) => JsonValue::Number(serde_json::Number::from(i)),
        ValueRef::Int(i) => JsonValue::Number(serde_json::Number::from(i)),
        ValueRef::BigInt(i) => JsonValue::Number(serde_json::Number::from(i)),
        ValueRef::HugeInt(i) => serde_json::json!(i as i64),
        ValueRef::UTinyInt(u) => JsonValue::Number(serde_json::Number::from(u)),
        ValueRef::USmallInt(u) => JsonValue::Number(serde_json::Number::from(u)),
        ValueRef::UInt(u) => JsonValue::Number(serde_json::Number::from(u)),
        ValueRef::UBigInt(u) => serde_json::json!(u),
        ValueRef::UHugeInt(u) => serde_json::json!(u as u64),
        ValueRef::Float(f) => serde_json::Number::from_f64(f as f64)
            .map(JsonValue::Number)
            .unwrap_or(JsonValue::Null),
        ValueRef::Double(d) => serde_json::Number::from_f64(d)
            .map(JsonValue::Number)
            .unwrap_or(JsonValue::Null),
        ValueRef::Text(bytes) => {
            JsonValue::String(String::from_utf8_lossy(bytes).into_owned())
        }
        ValueRef::Blob(bytes) => {
            JsonValue::String(format!("<blob {} bytes>", bytes.len()))
        }
        ValueRef::Timestamp(unit, val) => {
            JsonValue::String(format!("{:?} {}", unit, val))
        }
        _ => JsonValue::String(format!("{:?}", val)),
    }
}

#[tauri::command]
pub fn duckdb_is_native() -> bool {
    true
}

#[tauri::command]
pub fn duckdb_get_stats(
    state: tauri::State<'_, DuckDbState>,
) -> Result<EngineStats, String> {
    state.get_stats()
}

#[tauri::command]
pub fn duckdb_query(
    sql: String,
    state: tauri::State<'_, DuckDbState>,
) -> Result<NativeQueryResult, String> {
    state.query(&sql)
}

#[tauri::command]
pub fn duckdb_execute(
    sql: String,
    state: tauri::State<'_, DuckDbState>,
) -> Result<NativeExecuteResult, String> {
    state.execute(&sql)
}

#[tauri::command]
pub fn duckdb_load_csv_file(
    table_name: String,
    file_path: String,
    state: tauri::State<'_, DuckDbState>,
) -> Result<NativeQueryResult, String> {
    state.load_csv_file(&table_name, &file_path)
}

#[tauri::command]
pub fn duckdb_load_csv_text(
    table_name: String,
    csv_content: String,
    state: tauri::State<'_, DuckDbState>,
) -> Result<NativeQueryResult, String> {
    state.load_csv_text(&table_name, &csv_content)
}

#[tauri::command]
pub fn duckdb_load_parquet_file(
    table_name: String,
    file_path: String,
    state: tauri::State<'_, DuckDbState>,
) -> Result<NativeQueryResult, String> {
    state.load_parquet_file(&table_name, &file_path)
}

#[tauri::command]
pub fn duckdb_load_json_text(
    table_name: String,
    json_content: String,
    state: tauri::State<'_, DuckDbState>,
) -> Result<NativeQueryResult, String> {
    state.load_json_text(&table_name, &json_content)
}

#[tauri::command]
pub fn duckdb_load_file_bytes(
    file_name: String,
    bytes: Vec<u8>,
    state: tauri::State<'_, DuckDbState>,
) -> Result<String, String> {
    state.load_file_bytes(&file_name, &bytes)
}

#[tauri::command]
pub fn duckdb_get_table_columns(
    table_name: String,
    state: tauri::State<'_, DuckDbState>,
) -> Result<Vec<TableColumnInfo>, String> {
    state.get_table_columns(&table_name)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_duckdb_state_in_memory() {
        let state = DuckDbState::new();
        let guard = state.conn.lock().unwrap();
        assert!(guard.is_some());
    }

    #[test]
    fn test_duckdb_query_execution() {
        let state = DuckDbState::new();

        // Execute CREATE TABLE
        let exec_res = state.execute(
            "CREATE TABLE test_sales (id INT, product VARCHAR, amount DOUBLE);",
        ).unwrap();
        assert_eq!(exec_res.rows_affected, 0);

        // Insert rows
        let insert_res = state.execute(
            "INSERT INTO test_sales VALUES (1, 'Prism Pro', 299.99), (2, 'Apogee Core', 499.50);",
        ).unwrap();
        assert_eq!(insert_res.rows_affected, 2);

        // Query rows
        let query_res = state.query(
            "SELECT id, product, amount FROM test_sales ORDER BY id ASC;",
        ).unwrap();

        assert_eq!(query_res.row_count, 2);
        assert_eq!(query_res.rows[0].get("product").unwrap(), "Prism Pro");
        assert_eq!(query_res.rows[1].get("product").unwrap(), "Apogee Core");
        assert!(query_res.latency_ms >= 0.0);
    }

    #[test]
    fn test_duckdb_stats() {
        let state = DuckDbState::new();
        let stats = state.get_stats().unwrap();
        assert!(stats.is_64bit);
        assert!(stats.num_threads >= 1);
        assert!(!stats.duckdb_version.is_empty());
    }

    #[test]
    fn test_duckdb_load_csv_text() {
        let state = DuckDbState::new();
        let csv = "order_id,category,revenue\n101,Electronics,1250.00\n102,Software,450.00\n";
        let res = state.load_csv_text("orders", csv).unwrap();

        assert_eq!(res.row_count, 2);
        assert_eq!(res.rows[0].get("category").unwrap(), "Electronics");
    }

    #[test]
    fn test_duckdb_load_json_text() {
        let state = DuckDbState::new();
        let json = r#"[{"id": 1, "name": "test"}, {"id": 2, "name": "demo"}]"#;
        let res = state.load_json_text("my_table", json);
        assert!(res.is_ok(), "load_json_text failed: {:?}", res.err());
    }
}
