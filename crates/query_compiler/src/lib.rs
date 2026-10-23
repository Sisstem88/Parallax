use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SchemaRelationship {
    pub id: String,
    pub from_table: String,
    pub from_column: String,
    pub to_table: String,
    pub to_column: String,
    pub cardinality: String,
    pub join_type: String,
}

pub struct QueryCompiler {
    pub relationships: Vec<SchemaRelationship>,
}

impl QueryCompiler {
    pub fn new(relationships: Vec<SchemaRelationship>) -> Self {
        Self { relationships }
    }

    /// Generates ANSI SQL Star-Schema joins from active relationships
    pub fn compile_joins(&self, anchor_table: &str) -> String {
        let mut sql = format!("FROM \"{}\"\n", anchor_table);
        for rel in &self.relationships {
            if rel.from_table == anchor_table {
                sql.push_str(&format!(
                    "{} JOIN \"{}\" ON \"{}\".\"{}\" = \"{}\".\"{}\"\n",
                    rel.join_type, rel.to_table, rel.from_table, rel.from_column, rel.to_table, rel.to_column
                ));
            } else if rel.to_table == anchor_table {
                sql.push_str(&format!(
                    "{} JOIN \"{}\" ON \"{}\".\"{}\" = \"{}\".\"{}\"\n",
                    rel.join_type, rel.from_table, rel.to_table, rel.to_column, rel.from_table, rel.from_column
                ));
            }
        }
        sql
    }
}
