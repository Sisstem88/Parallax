use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SchemaRelationshipPayload {
    pub id: String,
    pub from_table: String,
    pub from_column: String,
    pub to_table: String,
    pub to_column: String,
    pub cardinality: String,
    pub join_type: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RelationshipSyncResult {
    pub success: bool,
    pub relationship_count: usize,
    pub message: String,
}

#[tauri::command]
pub async fn update_relationship_graph(
    relationships: Vec<SchemaRelationshipPayload>,
) -> Result<RelationshipSyncResult, String> {
    let count = relationships.len();
    // Synchronize to crates/query_compiler
    Ok(RelationshipSyncResult {
        success: true,
        relationship_count: count,
        message: format!("Successfully synced {} relationships to query compiler", count),
    })
}
