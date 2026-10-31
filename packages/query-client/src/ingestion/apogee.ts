export interface ApogeeCoreRecord {
  core_id: string;
  title: string;
  category: string;
  status: string;
  description: string;
  owner: string | null;
  created_at: string;
  end_date: string | null;
  val_amount: number | null;
  val_type: string | null;
  iteration: number;
}

export interface ApogeeTaskRecord {
  task_id: string;
  title: string;
  category: string;
  phase: string;
  status: string;
  core_id: string | null;
  priority: number;
  story_points: number;
  burn_rate: number;
  is_blocked: boolean;
  blocker_count: number;
  created_at: string;
  end_date: string | null;
  sprint_number: number | null;
}

export interface ApogeeParsedWorkspace {
  signature: string;
  savedAt: string;
  cores: ApogeeCoreRecord[];
  tasks: ApogeeTaskRecord[];
  sprintInfo: {
    currentSprint: number;
    targetPoints: number;
    startDate?: string;
    endDate?: string;
  } | null;
}

/**
 * Validates and unpacks a native .apogee JSON workspace into relational datasets.
 */
export function parseApogeeWorkspace(content: string | Record<string, any>): ApogeeParsedWorkspace {
  const data = typeof content === 'string' ? JSON.parse(content) : content;

  if (!data || typeof data !== 'object') {
    throw new Error('Invalid Apogee file: content is not a valid JSON object.');
  }

  const isApogee = data.apogeeSignature === 'APOGEE_WORKSPACE' || (data.state && (data.state.cores || data.state.tasks));
  if (!isApogee) {
    throw new Error('File does not appear to be an Apogee workspace (missing APOGEE_WORKSPACE signature).');
  }

  const state = data.state || {};
  const rawCores: any[] = Array.isArray(state.cores) ? state.cores : [];
  const rawTasks: any[] = Array.isArray(state.tasks) ? state.tasks : [];
  const rawSprint = state.sprint || null;

  // Unpack Cores
  const cores: ApogeeCoreRecord[] = rawCores.map((c) => ({
    core_id: String(c.id || ''),
    title: String(c.title || 'Untitled Core'),
    category: String(c.category || 'General'),
    status: String(c.status || 'Active'),
    description: String(c.desc || ''),
    owner: c.owner ? String(c.owner) : null,
    created_at: c.createdAt ? String(c.createdAt).slice(0, 19).replace('T', ' ') : new Date().toISOString().slice(0, 19).replace('T', ' '),
    end_date: c.endDate ? String(c.endDate).slice(0, 10) : null,
    val_amount: typeof c.valAmount === 'number' ? c.valAmount : null,
    val_type: c.valType ? String(c.valType) : null,
    iteration: Number(c.currentIteration) || 1,
  }));

  // Unpack Tasks
  const tasks: ApogeeTaskRecord[] = rawTasks.map((t, idx) => {
    const coreId = Array.isArray(t.coreIds) && t.coreIds.length > 0 ? String(t.coreIds[0]) : null;
    const dependsOn = Array.isArray(t.dependsOn) ? t.dependsOn : [];
    const points = typeof t.oeiFib === 'number' ? t.oeiFib : 3;
    const phase = String(t.phase || 'Focus');
    const status = String(t.status || 'In Progress');
    const isBlocked = status.toLowerCase() === 'blocked' || dependsOn.length > 0;

    return {
      task_id: String(t.id || `task-${idx + 1}`),
      title: String(t.title || 'Untitled Task'),
      category: String(t.category || 'General'),
      phase,
      status,
      core_id: coreId,
      priority: phase === 'Focus' ? 1 : phase === 'Up Next' ? 2 : 3,
      story_points: points,
      burn_rate: parseFloat((points * 0.8).toFixed(2)),
      is_blocked: isBlocked,
      blocker_count: dependsOn.length,
      created_at: t.createdAt ? String(t.createdAt).slice(0, 19).replace('T', ' ') : new Date().toISOString().slice(0, 19).replace('T', ' '),
      end_date: t.endDate ? String(t.endDate).slice(0, 10) : null,
      sprint_number: t.sprintCompleted ? Number(t.sprintCompleted) : (rawSprint ? Number(rawSprint.number) : 1),
    };
  });

  return {
    signature: data.apogeeSignature || 'APOGEE_WORKSPACE',
    savedAt: data.savedAt || new Date().toISOString(),
    cores,
    tasks,
    sprintInfo: rawSprint
      ? {
          currentSprint: Number(rawSprint.number) || 1,
          targetPoints: Number(rawSprint.targetPoints) || 40,
          startDate: rawSprint.startDate,
          endDate: rawSprint.endDate,
        }
      : null,
  };
}
