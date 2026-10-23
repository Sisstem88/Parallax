import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { TableSummary } from './catalogStore';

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
  addRelationship: (rel: Omit<SchemaRelationship, 'id'>) => SchemaRelationship;
  removeRelationship: (id: string) => void;
  updateNodePosition: (tableName: string, x: number, y: number) => void;
  updateJoinType: (id: string, joinType: 'LEFT' | 'INNER') => void;
  setSelectedEdgeId: (id: string | null) => void;
  syncToRustCompiler: () => Promise<void>;
  autoLayoutStarSchema: (tableList: { name: string; type: 'fact' | 'dimension' }[]) => void;
  autoDetectRelationships: (tables: TableSummary[]) => number;
  validateSchema: (tableList: { name: string; type: 'fact' | 'dimension' }[]) => SchemaValidationResult;
  ensureNodesExist: (tables: { name: string; type: 'fact' | 'dimension' }[]) => void;
  resetToDefaultStarSchema: () => void;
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

      addRelationship: (rel) => {
        // Prevent duplicate relationship between same columns
        const existing = get().relationships.find(
          (r) =>
            (r.fromTable === rel.fromTable &&
              r.fromColumn === rel.fromColumn &&
              r.toTable === rel.toTable &&
              r.toColumn === rel.toColumn) ||
            (r.fromTable === rel.toTable &&
              r.fromColumn === rel.toColumn &&
              r.toTable === rel.fromTable &&
              r.toColumn === rel.fromColumn)
        );

        if (existing) {
          set({ selectedEdgeId: existing.id });
          return existing;
        }

        const newRel: SchemaRelationship = {
          ...rel,
          id: `rel-${rel.fromTable}_${rel.fromColumn}-${rel.toTable}_${rel.toColumn}-${Date.now().toString(36)}`,
        };

        set((state) => ({
          relationships: [...state.relationships, newRel],
          selectedEdgeId: newRel.id,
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
        const facts = tableList.filter((t) => t.type === 'fact' || t.name.startsWith('fact'));
        const dims = tableList.filter((t) => t.type !== 'fact' && !t.name.startsWith('fact'));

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
            x: centerX - 420,
            y: centerY - 120,
            isFactTable: false,
          };
          newNodes[dims[1].name] = {
            tableName: dims[1].name,
            x: centerX + 420,
            y: centerY - 120,
            isFactTable: false,
          };
          newNodes[dims[2].name] = {
            tableName: dims[2].name,
            x: centerX,
            y: centerY + 320,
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
        const facts = tables.filter((t) => t.type === 'fact' || t.name.startsWith('fact'));
        const dims = tables.filter((t) => t.type !== 'fact' && !t.name.startsWith('fact'));
        let addedCount = 0;

        facts.forEach((fact) => {
          fact.columns.forEach((factCol) => {
            dims.forEach((dim) => {
              dim.columns.forEach((dimCol) => {
                // Rule 1: Explicit FK target reference
                const isExplicitMatch =
                  factCol.fkTarget === `${dim.name}.${dimCol.name}` ||
                  factCol.fkTarget === dimCol.name;

                // Rule 2: Matching column name on primary keys or key suffixes (e.g. project_id == project_id)
                const isExactNameMatch =
                  factCol.name.toLowerCase() === dimCol.name.toLowerCase() &&
                  (factCol.name.endsWith('_id') ||
                    factCol.name.endsWith('_key') ||
                    factCol.name === 'id' ||
                    dimCol.isPrimaryKey);

                // Rule 3: Dimension table base name + _id matches fact column (e.g. dim_projects -> project_id)
                const dimBase = dim.name.replace(/^dim_/, '').replace(/s$/, '').toLowerCase();
                const isDerivedNameMatch =
                  dimCol.isPrimaryKey &&
                  factCol.name.toLowerCase() === `${dimBase}_id`;

                if (isExplicitMatch || isExactNameMatch || isDerivedNameMatch) {
                  const existing = get().relationships.find(
                    (r) =>
                      (r.fromTable === fact.name &&
                        r.fromColumn === factCol.name &&
                        r.toTable === dim.name &&
                        r.toColumn === dimCol.name) ||
                      (r.fromTable === dim.name &&
                        r.fromColumn === dimCol.name &&
                        r.toTable === fact.name &&
                        r.toColumn === factCol.name)
                  );

                  if (!existing) {
                    get().addRelationship({
                      fromTable: fact.name,
                      fromColumn: factCol.name,
                      toTable: dim.name,
                      toColumn: dimCol.name,
                      cardinality: 'N:1',
                      joinType: 'LEFT',
                    });
                    addedCount++;
                  }
                }
              });
            });
          });
        });

        return addedCount;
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

      resetToDefaultStarSchema: () => {
        set({
          nodes: INITIAL_NODES,
          relationships: INITIAL_RELATIONSHIPS,
          selectedEdgeId: null,
        });
      },

      syncToRustCompiler: async () => {
        const rels = get().relationships;
        const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

        if (isTauri) {
          try {
            const tauri = (window as any).__TAURI__ || (window as any).__TAURI_INTERNALS__;
            if (tauri && typeof tauri.invoke === 'function') {
              await tauri.invoke('update_relationship_graph', { relationships: rels });
            }
          } catch (err) {
            console.warn('Native update_relationship_graph invoke failed:', err);
          }
        } else {
          console.log('[Constellation] Synchronized relationship graph to memory compiler:', rels);
        }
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
