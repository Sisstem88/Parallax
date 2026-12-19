use std::collections::HashSet;
use std::collections::hash_map::RandomState;
use std::fs::OpenOptions;
use std::hash::{BuildHasher, Hasher};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;
use duckdb::{
    appender_params_from_iter,
    core::LogicalTypeId,
    types::{Value, ValueRef},
    Connection,
};

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

struct TempFileGuard {
    path: PathBuf,
}

impl Drop for TempFileGuard {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.path);
    }
}

fn create_unique_temp_file(prefix: &str, ext: &str, bytes: &[u8]) -> Result<PathBuf, String> {
    let temp_dir = std::env::temp_dir();
    let safe_prefix: String = prefix
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '_' { c } else { '_' })
        .take(48)
        .collect();
    let safe_ext: String = ext
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '.' || *c == '_')
        .collect();
    let pid = std::process::id();

    for _ in 0..32 {
        let seq = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let mut hasher = RandomState::new().build_hasher();
        hasher.write_u64(seq);
        hasher.write_u128(ts);
        let rand_bits = hasher.finish();

        let file_name = if safe_ext.is_empty() {
            format!("parallax_{}_{}_{}_{:016x}", safe_prefix, pid, seq, rand_bits)
        } else {
            format!("parallax_{}_{}_{}_{:016x}.{}", safe_prefix, pid, seq, rand_bits, safe_ext.trim_start_matches('.'))
        };
        let candidate = temp_dir.join(file_name);

        match OpenOptions::new().write(true).create_new(true).open(&candidate) {
            Ok(mut file) => {
                file.write_all(bytes).map_err(|e| e.to_string())?;
                return Ok(candidate);
            }
            Err(err) if err.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(err) => return Err(err.to_string()),
        }
    }

    Err("Failed to allocate unique temporary file".to_string())
}

fn logical_type_to_string(id: LogicalTypeId) -> String {
    match id {
        LogicalTypeId::Boolean => "BOOLEAN",
        LogicalTypeId::Tinyint => "TINYINT",
        LogicalTypeId::Smallint => "SMALLINT",
        LogicalTypeId::Integer => "INTEGER",
        LogicalTypeId::Bigint => "BIGINT",
        LogicalTypeId::Hugeint => "HUGEINT",
        LogicalTypeId::UTinyint => "UTINYINT",
        LogicalTypeId::USmallint => "USMALLINT",
        LogicalTypeId::UInteger => "UINTEGER",
        LogicalTypeId::UBigint => "UBIGINT",
        LogicalTypeId::UHugeint => "UHUGEINT",
        LogicalTypeId::Float => "FLOAT",
        LogicalTypeId::Double => "DOUBLE",
        LogicalTypeId::Decimal => "DECIMAL",
        LogicalTypeId::Varchar => "VARCHAR",
        LogicalTypeId::Blob => "BLOB",
        LogicalTypeId::Date => "DATE",
        LogicalTypeId::Time => "TIME",
        LogicalTypeId::TimeTZ => "TIMETZ",
        LogicalTypeId::Timestamp => "TIMESTAMP",
        LogicalTypeId::TimestampS => "TIMESTAMP_S",
        LogicalTypeId::TimestampMs => "TIMESTAMP_MS",
        LogicalTypeId::TimestampNs => "TIMESTAMP_NS",
        LogicalTypeId::TimestampTZ => "TIMESTAMPTZ",
        LogicalTypeId::Interval => "INTERVAL",
        LogicalTypeId::Uuid => "UUID",
        LogicalTypeId::List => "LIST",
        LogicalTypeId::Struct => "STRUCT",
        LogicalTypeId::Map => "MAP",
        LogicalTypeId::Enum => "ENUM",
        LogicalTypeId::Array => "ARRAY",
        _ => "VARCHAR",
    }
    .to_string()
}

pub struct DuckDbState {
    pub conn: Mutex<Option<Connection>>,
    pending_temp_files: Mutex<HashSet<PathBuf>>,
}

impl Drop for DuckDbState {
    fn drop(&mut self) {
        if let Ok(mut paths) = self.pending_temp_files.lock() {
            for path in paths.drain() {
                let _ = std::fs::remove_file(path);
            }
        }
    }
}

impl DuckDbState {
    pub fn new() -> Self {
        let conn = Connection::open_in_memory().ok().and_then(|c| {
            // Lock down external filesystem / network access on the user query connection.
            c.execute_batch("SET enable_external_access = false;").ok()?;
            Some(c)
        });
        Self {
            conn: Mutex::new(conn),
            pending_temp_files: Mutex::new(HashSet::new()),
        }
    }

    fn consume_tracked_temp_file(&self, file_path: &str) -> Option<TempFileGuard> {
        let target = Path::new(file_path).to_path_buf();
        let mut guard = self.pending_temp_files.lock().ok()?;
        if guard.remove(&target) {
            Some(TempFileGuard { path: target })
        } else {
            None
        }
    }

    fn load_via_staging(&self, table_name: &str, staging_sql: &str) -> Result<NativeQueryResult, String> {
        let staging_conn = Connection::open_in_memory().map_err(|e| e.to_string())?;
        staging_conn.execute(staging_sql, []).map_err(|e| e.to_string())?;

        // Extract declared schema from staging table
        let mut schema_stmt = staging_conn
            .prepare("PRAGMA table_info('__parallax_staging');")
            .map_err(|e| e.to_string())?;
        let mut schema_rows = schema_stmt.query([]).map_err(|e| e.to_string())?;
        let mut col_defs = Vec::new();
        while let Some(row) = schema_rows.next().map_err(|e| e.to_string())? {
            let col_name: String = row.get(1).map_err(|e| e.to_string())?;
            let col_type: String = row.get(2).map_err(|e| e.to_string())?;
            let safe_col = col_name.replace('"', "\"\"");
            let safe_type = if col_type.trim().is_empty() { "VARCHAR".to_string() } else { col_type };
            col_defs.push(format!("\"{}\" {}", safe_col, safe_type));
        }
        drop(schema_rows);
        drop(schema_stmt);

        if col_defs.is_empty() {
            return Err("Loaded source produced zero columns".to_string());
        }

        let safe_table = table_name.replace('"', "\"\"");
        let create_sql = format!(
            "CREATE OR REPLACE TABLE \"{}\" ({});",
            safe_table,
            col_defs.join(", ")
        );

        {
            let guard = self.conn.lock().map_err(|e| e.to_string())?;
            let main_conn = guard
                .as_ref()
                .ok_or_else(|| "DuckDB connection is not initialized".to_string())?;

            main_conn.execute(&create_sql, []).map_err(|e| e.to_string())?;

            let mut read_stmt = staging_conn
                .prepare("SELECT * FROM __parallax_staging;")
                .map_err(|e| e.to_string())?;
            let mut rows_iter = read_stmt.query([]).map_err(|e| e.to_string())?;
            let col_count = col_defs.len();

            let mut appender = main_conn.appender(table_name).map_err(|e| e.to_string())?;
            while let Some(row) = rows_iter.next().map_err(|e| e.to_string())? {
                let mut vals: Vec<Value> = Vec::with_capacity(col_count);
                for idx in 0..col_count {
                    let val_ref = row.get_ref(idx).map_err(|e| e.to_string())?;
                    vals.push(val_ref.to_owned());
                }
                appender
                    .append_row(appender_params_from_iter(vals.iter()))
                    .map_err(|e| e.to_string())?;
            }
            appender.flush().map_err(|e| e.to_string())?;
        }

        self.query(&format!("SELECT * FROM \"{}\" LIMIT 100;", safe_table))
    }

    pub fn query(&self, sql: &str) -> Result<NativeQueryResult, String> {
        let start = Instant::now();
        let guard = self.conn.lock().map_err(|e| e.to_string())?;
        let conn = guard.as_ref().ok_or_else(|| "DuckDB connection is not initialized".to_string())?;

        let mut stmt = conn.prepare(sql).map_err(|e| e.to_string())?;
        let mut rows_iter = stmt.query([]).map_err(|e| e.to_string())?;
        let col_names = rows_iter.as_ref().map(|s| s.column_names()).unwrap_or_default();
        let col_types: Vec<String> = rows_iter
            .as_ref()
            .map(|s| {
                (0..col_names.len())
                    .map(|idx| logical_type_to_string(s.column_logical_type(idx).id()))
                    .collect()
            })
            .unwrap_or_else(|| vec!["VARCHAR".to_string(); col_names.len()]);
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

        let columns = col_names
            .into_iter()
            .zip(col_types)
            .map(|(name, data_type)| ColumnMeta { name, data_type })
            .collect();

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
        let _temp_guard = self.consume_tracked_temp_file(file_path);
        let escaped_path = file_path.replace('\'', "''");
        let sql = format!(
            "CREATE TABLE __parallax_staging AS SELECT * FROM read_csv_auto('{}');",
            escaped_path
        );
        self.load_via_staging(table_name, &sql)
    }

    pub fn load_csv_text(&self, table_name: &str, csv_content: &str) -> Result<NativeQueryResult, String> {
        let temp_file = create_unique_temp_file(table_name, "csv", csv_content.as_bytes())?;
        let _guard = TempFileGuard { path: temp_file.clone() };
        self.load_csv_file(table_name, &temp_file.to_string_lossy())
    }

    pub fn load_parquet_file(&self, table_name: &str, file_path: &str) -> Result<NativeQueryResult, String> {
        let _temp_guard = self.consume_tracked_temp_file(file_path);
        let escaped_path = file_path.replace('\'', "''");
        let sql = format!(
            "CREATE TABLE __parallax_staging AS SELECT * FROM read_parquet('{}');",
            escaped_path
        );
        self.load_via_staging(table_name, &sql)
    }

    pub fn load_json_text(&self, table_name: &str, json_content: &str) -> Result<NativeQueryResult, String> {
        let temp_file = create_unique_temp_file(table_name, "json", json_content.as_bytes())?;
        let _guard = TempFileGuard { path: temp_file.clone() };

        let escaped_path = temp_file.to_string_lossy().replace('\'', "''");

        // Attempt 1: load with ignore_errors and generous object size
        let sql = format!(
            "CREATE TABLE __parallax_staging AS SELECT * FROM read_json_auto('{}', ignore_errors=true, maximum_object_size=134217728);",
            escaped_path
        );
        match self.load_via_staging(table_name, &sql) {
            Ok(res) => Ok(res),
            Err(first_err) => {
                // Fallback attempt: standard read_json_auto
                let fallback_sql = format!(
                    "CREATE TABLE __parallax_staging AS SELECT * FROM read_json_auto('{}');",
                    escaped_path
                );
                self.load_via_staging(table_name, &fallback_sql).map_err(|_| first_err)
            }
        }
    }

    pub fn load_file_bytes(&self, file_name: &str, bytes: &[u8]) -> Result<String, String> {
        let path_obj = Path::new(file_name);
        let stem = path_obj.file_stem().and_then(|s| s.to_str()).unwrap_or("bin");
        let ext = path_obj.extension().and_then(|s| s.to_str()).unwrap_or("");
        let temp_file = create_unique_temp_file(&format!("bin_{}", stem), ext, bytes)?;
        let path_str = temp_file.to_string_lossy().to_string();
        if let Ok(mut pending) = self.pending_temp_files.lock() {
            pending.insert(temp_file);
        }
        Ok(path_str)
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

    #[test]
    fn test_duckdb_blocks_external_access_in_user_queries() {
        let state = DuckDbState::new();
        let err = state.query("SELECT * FROM read_csv_auto('/etc/passwd');").unwrap_err();
        assert!(
            err.to_lowercase().contains("external") || err.to_lowercase().contains("disabled"),
            "Unexpected error message: {err}"
        );

        let copy_err = state.execute("COPY (SELECT 1) TO '/tmp/parallax_should_fail.csv';").unwrap_err();
        assert!(
            copy_err.to_lowercase().contains("external") || copy_err.to_lowercase().contains("disabled"),
            "Unexpected COPY error message: {copy_err}"
        );
    }

    #[test]
    fn test_duckdb_reports_real_column_types() {
        let state = DuckDbState::new();
        state
            .execute("CREATE TABLE typed_tbl (id INTEGER, label VARCHAR, score DOUBLE);")
            .unwrap();
        state
            .execute("INSERT INTO typed_tbl VALUES (1, 'alpha', 9.5);")
            .unwrap();
        let res = state.query("SELECT id, label, score FROM typed_tbl;").unwrap();
        assert_eq!(res.columns.len(), 3);
        assert_eq!(res.columns[0].data_type, "INTEGER");
        assert_eq!(res.columns[1].data_type, "VARCHAR");
        assert_eq!(res.columns[2].data_type, "DOUBLE");
    }

    #[test]
    fn test_duckdb_load_file_bytes_creates_unique_and_cleans_up() {
        let state = DuckDbState::new();
        let csv_bytes = b"id,name\n1,Alice\n2,Bob\n";
        let path1 = state.load_file_bytes("data.csv", csv_bytes).unwrap();
        let path2 = state.load_file_bytes("data.csv", csv_bytes).unwrap();
        assert_ne!(path1, path2);
        assert!(Path::new(&path1).exists());
        assert!(Path::new(&path2).exists());

        let loaded = state.load_csv_file("people", &path1).unwrap();
        assert_eq!(loaded.row_count, 2);
        assert!(!Path::new(&path1).exists(), "Temp file should be cleaned up after load");

        drop(state);
        assert!(!Path::new(&path2).exists(), "Unused temp file should be cleaned up on drop");
    }
}
