use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum TableType {
    Fact,
    Dimension,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ColumnDataType {
    Int,
    BigInt,
    Varchar,
    Float,
    Double,
    Timestamp,
    Boolean,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColumnProfile {
    pub name: String,
    pub data_type: ColumnDataType,
    pub null_percentage: f64,
    pub distinct_count: usize,
    pub min_val: Option<String>,
    pub max_val: Option<String>,
    pub histogram: Vec<u32>,
    pub is_primary_key: bool,
    pub is_foreign_key: bool,
    pub fk_target: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableSummary {
    pub name: String,
    pub table_type: TableType,
    pub source_path: String,
    pub format: String,
    pub row_count: usize,
    pub column_count: usize,
    pub memory_size: String,
    pub columns: Vec<ColumnProfile>,
}

pub struct CatalogManager {
    // In full native runtime, wraps duckdb::Connection
}

impl CatalogManager {
    pub fn new() -> Self {
        Self {}
    }

    /// Registers a local Parquet file as a zero-copy DuckDB view
    pub fn register_parquet_view(&self, table_name: &str, file_path: &str) -> Result<String, String> {
        let sql = format!(
            "CREATE OR REPLACE VIEW \"{}\" AS SELECT * FROM read_parquet('{}');",
            table_name, file_path
        );
        Ok(sql)
    }

    /// Registers a local CSV file with DuckDB automatic delimiter and schema inference
    pub fn register_csv_view(&self, table_name: &str, file_path: &str) -> Result<String, String> {
        let sql = format!(
            "CREATE OR REPLACE VIEW \"{}\" AS SELECT * FROM read_csv_auto('{}');",
            table_name, file_path
        );
        Ok(sql)
    }

    /// Mounts an Apogee SQLite database via DuckDB sqlite_scanner extension
    pub fn register_sqlite_bridge(&self, db_path: &str) -> Result<String, String> {
        let sql = format!(
            "INSTALL sqlite_scanner; LOAD sqlite_scanner; ATTACH '{}' AS apogee_db (TYPE SQLITE);",
            db_path
        );
        Ok(sql)
    }

    /// Generates schema and statistical profiling query
    pub fn generate_profile_query(&self, table_name: &str) -> String {
        format!("SUMMARIZE \"{}\";", table_name)
    }
}
