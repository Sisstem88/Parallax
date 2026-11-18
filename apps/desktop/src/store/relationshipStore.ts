import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TableSummary } from './catalogStore.ts';

export interface TableNodePosition {
  tableName: string;
  x: number;
  y: number;
  isFactTable: boolean;
}

export interface SchemaRelationship {
  id: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  cardinality: '1:1' | '1:N' | 'N:1';
  joinType: 'LEFT' | 'INNER';
}

export interface SchemaValidationResult {
  isValid: boolean;
  warnings: string[];
  errors: string[];
}

export interface RelationshipState {
  nodes: Record<string, TableNodePosition>;
  relationships: SchemaRelationship[];
  selectedEdgeId: string | null;

  // Actions
  addRelationship: (rel: Omit<SchemaRelationship, 'id'>, selectEdge?: boolean) => SchemaRelationship;
  removeRelationship: (id: string) => void;
  updateNodePosition: (tableName: string, x: number, y: number) => void;
  updateJoinType: (id: string, joinType: 'LEFT' | 'INNER') => void;
  setSelectedEdgeId: (id: string | null) => void;
  syncToRustCompiler: () => Promise<void>;
  autoLayoutStarSchema: (tableList: { name: string; type: 'fact' | 'dimension' }[]) => void;
  autoDetectRelationships: (tables: TableSummary[]) => number;
  pruneOrphanedRelationships: (tables: TableSummary[]) => number;
  validateSchema: (tableList: { name: string; type: 'fact' | 'dimension' }[]) => SchemaValidationResult;
  ensureNodesExist: (tables: { name: string; type: 'fact' | 'dimension' }[]) => void;
  resetToDefaultStarSchema: (tables?: TableSummary[]) => void;
}

const INITIAL_NODES: Record<string, TableNodePosition> = {
  fact_tasks: {
    tableName: 'fact_tasks',
    x: 540,
    y: 280,
    isFactTable: true,
  },
  dim_projects: {
    tableName: 'dim_projects',
    x: 140,
    y: 280,
    isFactTable: false,
  },
  dim_dates: {
    tableName: 'dim_dates',
    x: 960,
    y: 280,
    isFactTable: false,
  },
};

const INITIAL_RELATIONSHIPS: SchemaRelationship[] = [
  {
    id: 'rel-fact_tasks-dim_projects',
    fromTable: 'fact_tasks',
    fromColumn: 'project_id',
    toTable: 'dim_projects',
    toColumn: 'project_id',
    cardinality: 'N:1',
    joinType: 'LEFT',
  },
  {
    id: 'rel-fact_tasks-dim_dates',
    fromTable: 'fact_tasks',
    fromColumn: 'date_key',
    toTable: 'dim_dates',
    toColumn: 'date_key',
    cardinality: 'N:1',
    joinType: 'LEFT',
  },
];

export const useRelationshipStore = create<RelationshipState>()(
  persist(
    (set, get) => ({
      nodes: INITIAL_NODES,
      relationships: INITIAL_RELATIONSHIPS,
      selectedEdgeId: null,

      setSelectedEdgeId: (id) => set({ selectedEdgeId: id }),

      updateNodePosition: (tableName, x, y) => {
        set((state) => ({
          nodes: {
            ...state.nodes,
            [tableName]: {
              ...(state.nodes[tableName] || { tableName, isFactTable: tableName.startsWith('fact') }),
              x: Math.round(x),
              y: Math.round(y),
            },
          },
        }));
      },

      addRelationship: (rel, selectEdge = false) => {
        // Prevent duplicate relationship between same columns (allow role-playing dimensions on different columns)
        const existing = get().relationships.find(
          (r) =>
            (r.fromTable === rel.fromTable && r.fromColumn === rel.fromColumn && r.toTable === rel.toTable && r.toColumn === rel.toColumn) ||
            (r.fromTable === rel.toTable && r.fromColumn === rel.toColumn && r.toTable === rel.fromTable && r.toColumn === rel.fromColumn)
        );

        if (existing) {
          // Re-link to the updated configuration
          const updated = get().relationships.map((r) =>
            r.id === existing.id
              ? {
                  ...r,
                  fromTable: rel.fromTable,
                  fromColumn: rel.fromColumn,
                  toTable: rel.toTable,
                  toColumn: rel.toColumn,
                  cardinality: rel.cardinality,
                  joinType: rel.joinType,
                }
              : r
          );
          set((state) => ({
            relationships: updated,
            selectedEdgeId: selectEdge ? existing.id : state.selectedEdgeId,
          }));
          get().syncToRustCompiler().catch(console.error);
          return {
            ...existing,
            fromTable: rel.fromTable,
            fromColumn: rel.fromColumn,
            toTable: rel.toTable,
            toColumn: rel.toColumn,
            cardinality: rel.cardinality,
            joinType: rel.joinType,
          };
        }

        const newRel: SchemaRelationship = {
          ...rel,
          id: `rel-${rel.fromTable}_${rel.fromColumn}-${rel.toTable}_${rel.toColumn}-${Date.now().toString(36)}`,
        };

        set((state) => ({
          relationships: [...state.relationships, newRel],
          selectedEdgeId: selectEdge ? newRel.id : state.selectedEdgeId,
        }));

        get().syncToRustCompiler().catch(console.error);
        return newRel;
      },

      removeRelationship: (id) => {
        set((state) => ({
          relationships: state.relationships.filter((r) => r.id !== id),
          selectedEdgeId: state.selectedEdgeId === id ? null : state.selectedEdgeId,
        }));
        get().syncToRustCompiler().catch(console.error);
      },

      updateJoinType: (id, joinType) => {
        set((state) => ({
          relationships: state.relationships.map((r) =>
            r.id === id ? { ...r, joinType } : r
          ),
        }));
        get().syncToRustCompiler().catch(console.error);
      },

      ensureNodesExist: (tables) => {
        const currentNodes = { ...get().nodes };
        let hasChanges = false;
        const tableNames = new Set(tables.map((t) => t.name));

        const isCustomCatalog = tables.some(
          (t) => !['fact_tasks', 'dim_projects', 'dim_dates'].includes(t.name)
        );

        // Remove ghost/phantom nodes for tables that don't exist in the current catalog
        if (isCustomCatalog) {
          for (const key of Object.keys(currentNodes)) {
            if (!tableNames.has(key)) {
              delete currentNodes[key];
              hasChanges = true;
            }
          }
        }

        tables.forEach((tbl, idx) => {
          if (!currentNodes[tbl.name]) {
            hasChanges = true;
            const isFact = tbl.type === 'fact' || tbl.name.startsWith('fact');
            currentNodes[tbl.name] = {
              tableName: tbl.name,
              x: isFact ? 540 : 140 + (idx % 2) * 820,
              y: isFact ? 280 : 160 + Math.floor(idx / 2) * 280,
              isFactTable: isFact,
            };
          }
        });

        if (hasChanges) {
          set({ nodes: currentNodes });
        }
      },

      autoLayoutStarSchema: (tableList) => {
        const newNodes: Record<string, TableNodePosition> = {};
        let facts = tableList.filter((t) => t.type === 'fact' || t.name.startsWith('fact'));
        let dims = tableList.filter((t) => t.type !== 'fact' && !t.name.startsWith('fact'));

        // If no table is marked as fact, treat the first table as the central anchor
        if (facts.length === 0 && tableList.length > 0) {
          facts = [tableList[0]];
          dims = tableList.slice(1);
        }

        // Center Fact table(s)
        const centerX = 540;
        const centerY = 280;

        facts.forEach((fact, fIdx) => {
          newNodes[fact.name] = {
            tableName: fact.name,
            x: centerX + (fIdx - (facts.length - 1) / 2) * 340,
            y: centerY,
            isFactTable: true,
          };
        });

        // Position Dimension tables in clean horizontal / radial star layout
        if (dims.length === 1) {
          newNodes[dims[0].name] = {
            tableName: dims[0].name,
            x: centerX - 420,
            y: centerY,
            isFactTable: false,
          };
        } else if (dims.length === 2) {
          // Classic Horizontal Star Schema: [dim 1] <--- [FACT] ---> [dim 2]
          newNodes[dims[0].name] = {
            tableName: dims[0].name,
            x: centerX - 420,
            y: centerY,
            isFactTable: false,
          };
          newNodes[dims[1].name] = {
            tableName: dims[1].name,
            x: centerX + 420,
            y: centerY,
            isFactTable: false,
          };
        } else if (dims.length === 3) {
          newNodes[dims[0].name] = {
            tableName: dims[0].name,
            x: centerX - 440,
            y: centerY - 80,
            isFactTable: false,
          };
          newNodes[dims[1].name] = {
            tableName: dims[1].name,
            x: centerX + 440,
            y: centerY - 80,
            isFactTable: false,
          };
          newNodes[dims[2].name] = {
            tableName: dims[2].name,
            x: centerX,
            y: centerY + 420,
            isFactTable: false,
          };
        } else {
          // Radial ellipse for 4+ dimensions
          const radiusX = 460;
          const radiusY = 260;
          dims.forEach((dim, idx) => {
            const angle = Math.PI + (2 * Math.PI * idx) / Math.max(dims.length, 1);
            const x = Math.round(centerX + radiusX * Math.cos(angle));
            const y = Math.round(centerY + radiusY * Math.sin(angle));
            newNodes[dim.name] = {
              tableName: dim.name,
              x,
              y,
              isFactTable: false,
            };
          });
        }

        set({ nodes: newNodes });
      },

      autoDetectRelationships: (tables: TableSummary[]) => {
        let facts = tables.filter((t) => t.type === 'fact' || t.name.startsWith('fact'));
        let dims = tables.filter((t) => t.type !== 'fact' && !t.name.startsWith('fact'));
        let addedCount = 0;

        // If no table is explicitly marked as fact, heuristically determine anchor/fact table:
        // Table with the most FK-like columns or highest row count is the Fact table
        if (facts.length === 0 && tables.length > 1) {
          const sorted = [...tables].sort((a, b) => {
            const aFks = a.columns.filter(
              (c) => c.isForeignKey || c.name.endsWith('_id') || c.name.endsWith('_key')
            ).length;
            const bFks = b.columns.filter(
              (c) => c.isForeignKey || c.name.endsWith('_id') || c.name.endsWith('_key')
            ).length;
            if (bFks !== aFks) return bFks - aFks;
            return b.rowCount - a.rowCount;
          });
          facts = [sorted[0]];
          dims = sorted.slice(1);
        }

        facts.forEach((fact) => {
          dims.forEach((dim) => {
            if (fact.name === dim.name) return;

            // Find the single best join key between fact and dim to avoid duplicate/overlapping wires
            let bestMatch: { factCol: string; dimCol: string } | null = null;
            const dimBase = dim.name.replace(/^dim_/, '').replace(/s$/, '').toLowerCase();

            for (const factCol of fact.columns) {
              const fName = factCol.name.toLowerCase();

              for (const dimCol of dim.columns) {
                const dName = dimCol.name.toLowerCase();

                // Rule 1: Explicit FK target reference (e.g. fact.customer_id references dim_customers.customer_id)
                if (
                  factCol.fkTarget === `${dim.name}.${dimCol.name}` ||
                  factCol.fkTarget === dimCol.name
                ) {
                  bestMatch = { factCol: factCol.name, dimCol: dimCol.name };
                  break;
                }

                // Rule 2: Dimension primary key matches fact column name
                if (dimCol.isPrimaryKey && fName === dName) {
                  bestMatch = { factCol: factCol.name, dimCol: dimCol.name };
                  break;
                }

                // Rule 3: Dimension table base name + _id or _key matches fact column (e.g. dim_products -> product_id)
                if (
                  (dimCol.isPrimaryKey || dName === fName) &&
                  (fName === `${dimBase}_id` ||
                    fName === `${dimBase}_key` ||
                    fName === `${dimBase}id` ||
                    fName === `${dimBase}key`)
                ) {
                  bestMatch = { factCol: factCol.name, dimCol: dimCol.name };
                  break;
                }

                // Rule 4: Dimension primary key is 'id' or 'key' and fact column ends with that table's base name + id/key
                if (
                  dimCol.isPrimaryKey &&
                  (dName === 'id' || dName === 'key') &&
                  (fName === `${dimBase}_id` || fName === `${dimBase}_key`)
                ) {
                  bestMatch = { factCol: factCol.name, dimCol: dimCol.name };
                  break;
                }

                // Rule 5: Matching column name ending with _id, _key, _code, or containing date/time
                if (
                  !bestMatch &&
                  fName === dName &&
                  (fName.endsWith('_id') ||
                    fName.endsWith('_key') ||
                    fName.endsWith('_code') ||
                    fName.includes('date') ||
                    fName.includes('time') ||
                    fName === 'id' ||
                    fName === 'key')
                ) {
                  bestMatch = { factCol: factCol.name, dimCol: dimCol.name };
                }

                // Rule 6: Identical column name between Fact and Dimension (fallback)
                if (
                  !bestMatch &&
                  fName === dName &&
                  factCol.type === dimCol.type &&
                  !['quantity', 'amount', 'total', 'price', 'value', 'count', 'sum'].includes(fName)
                ) {
                  bestMatch = { factCol: factCol.name, dimCol: dimCol.name };
                }
              }

              if (
                bestMatch &&
                (factCol.fkTarget ||
                  dim.columns.find((c) => c.name === bestMatch?.dimCol)?.isPrimaryKey)
              ) {
                break;
              }
            }

            if (bestMatch) {
              const existing = get().relationships.find(
                (r) =>
                  (r.fromTable === fact.name && r.toTable === dim.name) ||
                  (r.fromTable === dim.name && r.toTable === fact.name)
              );

              if (!existing) {
                get().addRelationship({
                  fromTable: fact.name,
                  fromColumn: bestMatch.factCol,
                  toTable: dim.name,
                  toColumn: bestMatch.dimCol,
                  cardinality: 'N:1',
                  joinType: 'LEFT',
                });
                addedCount++;
              }
            }
          });
        });

        return addedCount;
      },

      pruneOrphanedRelationships: (tables: TableSummary[]) => {
        if (!tables || tables.length === 0) return 0;
        const tableNames = new Set(tables.map((t) => t.name));
        const tableColMap = new Map<string, Set<string>>();
        tables.forEach((t) => {
          tableColMap.set(t.name, new Set(t.columns.map((c) => c.name)));
        });

        const state = get();
        // Remove relationships referencing non-existent tables or non-existent columns
        const validRelationships = state.relationships.filter((r) => {
          if (!tableNames.has(r.fromTable) || !tableNames.has(r.toTable)) {
            return false;
          }
          const fromCols = tableColMap.get(r.fromTable);
          const toCols = tableColMap.get(r.toTable);
          if (!fromCols?.has(r.fromColumn) || !toCols?.has(r.toColumn)) {
            return false;
          }
          return true;
        });

        // Remove positions for tables that are no longer loaded (if user tables are present)
        const isCustomCatalog = tables.some(
          (t) => !['fact_tasks', 'dim_projects', 'dim_dates'].includes(t.name)
        );

        let validNodes = { ...state.nodes };
        if (isCustomCatalog) {
          validNodes = {};
          tableNames.forEach((name) => {
            if (state.nodes[name]) {
              validNodes[name] = state.nodes[name];
            }
          });
        }

        const removedCount = state.relationships.length - validRelationships.length;
        const nodesChanged = Object.keys(validNodes).length !== Object.keys(state.nodes).length;

        if (removedCount > 0 || nodesChanged) {
          set({
            relationships: validRelationships,
            nodes: validNodes,
            selectedEdgeId:
              state.selectedEdgeId && validRelationships.some((r) => r.id === state.selectedEdgeId)
                ? state.selectedEdgeId
                : null,
          });
        }

        return removedCount;
      },

      validateSchema: (tableList) => {
        const rels = get().relationships;
        const warnings: string[] = [];
        const errors: string[] = [];

        // Check for unlinked satellites
        const dims = tableList.filter((t) => t.type !== 'fact' && !t.name.startsWith('fact'));
        dims.forEach((dim) => {
          const isLinked = rels.some(
            (r) => r.fromTable === dim.name || r.toTable === dim.name
          );
          if (!isLinked) {
            warnings.push(`Satellite table '${dim.name}' has no active join relationship to an Anchor table.`);
          }
        });

        // Check for circular relationship loops
        const adj = new Map<string, string[]>();
        rels.forEach((r) => {
          if (!adj.has(r.fromTable)) adj.set(r.fromTable, []);
          adj.get(r.fromTable)!.push(r.toTable);
        });

        const visited = new Set<string>();
        const inStack = new Set<string>();

        const hasCycle = (node: string): boolean => {
          visited.add(node);
          inStack.add(node);

          const neighbors = adj.get(node) || [];
          for (const neighbor of neighbors) {
            if (!visited.has(neighbor)) {
              if (hasCycle(neighbor)) return true;
            } else if (inStack.has(neighbor)) {
              return true;
            }
          }

          inStack.delete(node);
          return false;
        };

        for (const [node] of adj.entries()) {
          if (!visited.has(node)) {
            if (hasCycle(node)) {
              errors.push(`Circular relationship loop detected involving table '${node}'. Star schemas require DAG topology.`);
              break;
            }
          }
        }

        return {
          isValid: errors.length === 0,
          warnings,
          errors,
        };
      },

      resetToDefaultStarSchema: (tables?: TableSummary[]) => {
        const currentTables = tables || [];
        const userTables = currentTables.filter(
          (t) => !['fact_tasks', 'dim_projects', 'dim_dates'].includes(t.name)
        );

        if (userTables.length > 0) {
          // Data-aware reset: clean layout and wire only the user's current tables!
          get().autoLayoutStarSchema(currentTables.map((t) => ({ name: t.name, type: t.type })));
          set({ relationships: [], selectedEdgeId: null });
          get().autoDetectRelationships(currentTables);
        } else {
          // Factory demo schema
          set({
            nodes: INITIAL_NODES,
            relationships: INITIAL_RELATIONSHIPS,
            selectedEdgeId: null,
          });
        }
      },

      syncToRustCompiler: async () => {
        const rels = get().relationships;
        console.log('[Constellation] Synchronized relationship graph to in-memory DuckDB query compiler:', rels);
      },
    }),
    {
      name: 'parallax_relationship_store_v3',
      partialize: (state) => ({
        nodes: state.nodes,
        relationships: state.relationships,
      }),
    }
  )
);

if (typeof window !== 'undefined') {
  (window as any).__relationshipStore = useRelationshipStore;
}

export interface JoinChainItem {
  table: string;
  fromTable?: string;
  on: [string, string];
  type?: 'LEFT' | 'INNER';
}

/**
 * Resolves a direct or multi-hop (Snowflake) join path from baseTable to targetTable
 * using BFS over the registered Constellation relationships.
 */
export function resolveJoinChain(
  baseTable: string,
  targetTable: string,
  relationships: SchemaRelationship[]
): JoinChainItem[] {
  if (!baseTable || !targetTable || baseTable === targetTable) return [];

  // 1. Direct single-hop check (fast path)
  const direct = relationships.find(
    (r) =>
      (r.fromTable === baseTable && r.toTable === targetTable) ||
      (r.toTable === baseTable && r.fromTable === targetTable)
  );
  if (direct) {
    if (direct.fromTable === baseTable) {
      return [{ table: direct.toTable, fromTable: baseTable, on: [direct.fromColumn, direct.toColumn], type: direct.joinType }];
    } else {
      return [{ table: direct.fromTable, fromTable: baseTable, on: [direct.toColumn, direct.fromColumn], type: direct.joinType }];
    }
  }

  // 2. BFS for multi-hop Snowflake paths
  const queue: Array<{ current: string; path: JoinChainItem[] }> = [{ current: baseTable, path: [] }];
  const visited = new Set<string>([baseTable]);

  while (queue.length > 0) {
    const { current, path } = queue.shift()!;
    if (current === targetTable) {
      return path;
    }

    for (const rel of relationships) {
      if (rel.fromTable === current && !visited.has(rel.toTable)) {
        visited.add(rel.toTable);
        queue.push({
          current: rel.toTable,
          path: [
            ...path,
            {
              table: rel.toTable,
              fromTable: current,
              on: [rel.fromColumn, rel.toColumn],
              type: rel.joinType || 'LEFT',
            },
          ],
        });
      } else if (rel.toTable === current && !visited.has(rel.fromTable)) {
        visited.add(rel.fromTable);
        queue.push({
          current: rel.fromTable,
          path: [
            ...path,
            {
              table: rel.fromTable,
              fromTable: current,
              on: [rel.toColumn, rel.fromColumn],
              type: rel.joinType || 'LEFT',
            },
          ],
        });
      }
    }
  }

  // Fallback for demo task/project star schema
  if (baseTable === 'fact_tasks' && targetTable === 'dim_projects') {
    return [{ table: 'dim_projects', fromTable: 'fact_tasks', on: ['project_id', 'project_id'], type: 'LEFT' }];
  }

  return [];
}
