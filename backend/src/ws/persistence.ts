import * as Y from 'yjs';
import type { DataTypeConfig, FlowEdgeData, FlowNodeData, ResearchTopic } from '@timeline/shared';
import { asBool, asBytes, execute, parseJson, queryAll, queryOne } from '../db.js';

export interface DocSnapshotData {
  nodes: FlowNodeData[];
  edges: FlowEdgeData[];
  topics: ResearchTopic[];
  dataTypes: DataTypeConfig[];
}

export function extractDocData(doc: Y.Doc): DocSnapshotData {
  const nodesMap = doc.getMap<Y.Map<unknown>>('nodes');
  const edgesMap = doc.getMap<Y.Map<unknown>>('edges');
  const topicsMap = doc.getMap<Y.Map<unknown>>('topics');
  const dataTypesMap = doc.getMap<Y.Map<unknown>>('dataTypes');

  const nodes: FlowNodeData[] = [];
  nodesMap.forEach((ymap) => {
    const obj = ymap instanceof Y.Map ? ymap.toJSON() : ymap;
    if (obj && typeof obj === 'object' && obj.id) {
      nodes.push(obj as FlowNodeData);
    }
  });

  const edges: FlowEdgeData[] = [];
  edgesMap.forEach((ymap) => {
    const obj = ymap instanceof Y.Map ? ymap.toJSON() : ymap;
    if (obj && typeof obj === 'object' && obj.id) {
      edges.push(obj as FlowEdgeData);
    }
  });

  const topics: ResearchTopic[] = [];
  topicsMap.forEach((ymap) => {
    const obj = ymap instanceof Y.Map ? ymap.toJSON() : ymap;
    if (obj && typeof obj === 'object' && obj.id) {
      topics.push(obj as ResearchTopic);
    }
  });

  const dataTypes: DataTypeConfig[] = [];
  dataTypesMap.forEach((ymap) => {
    const obj = ymap instanceof Y.Map ? ymap.toJSON() : ymap;
    if (obj && typeof obj === 'object' && obj.key) {
      dataTypes.push(obj as DataTypeConfig);
    }
  });

  return { nodes, edges, topics, dataTypes };
}

export function populateDocFromData(doc: Y.Doc, data: DocSnapshotData, clearExisting = false): void {
  doc.transact(() => {
    const nodesMap = doc.getMap<Y.Map<unknown>>('nodes');
    const edgesMap = doc.getMap<Y.Map<unknown>>('edges');
    const topicsMap = doc.getMap<Y.Map<unknown>>('topics');
    const dataTypesMap = doc.getMap<Y.Map<unknown>>('dataTypes');

    if (clearExisting) {
      nodesMap.clear();
      edgesMap.clear();
      topicsMap.clear();
      dataTypesMap.clear();
    }

    for (const node of data.nodes) {
      const ynode = new Y.Map<unknown>();
      for (const [k, v] of Object.entries(node)) {
        ynode.set(k, v);
      }
      nodesMap.set(node.id, ynode);
    }

    for (const edge of data.edges) {
      const yedge = new Y.Map<unknown>();
      for (const [k, v] of Object.entries(edge)) {
        yedge.set(k, v);
      }
      edgesMap.set(edge.id, yedge);
    }

    for (const topic of data.topics) {
      const ytopic = new Y.Map<unknown>();
      for (const [k, v] of Object.entries(topic)) {
        ytopic.set(k, v);
      }
      topicsMap.set(topic.id, ytopic);
    }

    for (const dt of data.dataTypes) {
      const ydt = new Y.Map<unknown>();
      for (const [k, v] of Object.entries(dt)) {
        ydt.set(k, v);
      }
      dataTypesMap.set(dt.key, ydt);
    }
  }, 'server-hydrate');
}

export async function loadProjectDataFromDb(projectId: string): Promise<DocSnapshotData> {
  const nodeRows = await queryAll<Record<string, unknown>>(
    'SELECT * FROM flow_nodes WHERE project_id = ?',
    [projectId],
  );
  const edgeRows = await queryAll<Record<string, unknown>>(
    'SELECT * FROM flow_edges WHERE project_id = ?',
    [projectId],
  );
  const topicRows = await queryAll<Record<string, unknown>>(
    'SELECT * FROM research_topics WHERE project_id = ? ORDER BY sort_order ASC',
    [projectId],
  );
  const typeRows = await queryAll<Record<string, unknown>>(
    'SELECT * FROM data_type_configs WHERE project_id = ? ORDER BY sort_order ASC',
    [projectId],
  );

  const nodes: FlowNodeData[] = nodeRows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    kind: r.kind as FlowNodeData['kind'],
    dataTypeKey: r.data_type_key ? String(r.data_type_key) : null,
    name: String(r.name),
    topicId: r.topic_id ? String(r.topic_id) : null,
    ownerIds: parseJson<string[]>(r.owner_ids, []),
    yearStart: Number(r.year_start ?? 1),
    yearEnd: Number(r.year_end ?? 5),
    status: (r.status as FlowNodeData['status']) || 'PLAN',
    securityLevel: (r.security_level as FlowNodeData['securityLevel']) || 'INTERNAL',
    description: String(r.description ?? ''),
    dataScale: String(r.data_scale ?? ''),
    dataFormat: String(r.data_format ?? ''),
    tags: parseJson<string[]>(r.tags, []),
    attrs: parseJson<Record<string, unknown>>(r.attrs, {}),
    posX: Number(r.pos_x ?? 0),
    posY: Number(r.pos_y ?? 0),
    width: r.width !== null && r.width !== undefined ? Number(r.width) : undefined,
    height: r.height !== null && r.height !== undefined ? Number(r.height) : undefined,
    parentId: r.parent_id ? String(r.parent_id) : null,
  }));

  const edges: FlowEdgeData[] = edgeRows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    sourceId: String(r.source_id),
    targetId: String(r.target_id),
    label: String(r.label ?? ''),
    frequency: (r.frequency as FlowEdgeData['frequency']) || 'ONCE',
    yearStart: Number(r.year_start ?? 1),
    note: String(r.note ?? ''),
  }));

  const topics: ResearchTopic[] = topicRows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    name: String(r.name),
    color: String(r.color ?? '#2563eb'),
    ownerIds: parseJson<string[]>(r.owner_ids, []),
    description: String(r.description ?? ''),
    sortOrder: Number(r.sort_order ?? 0),
  }));

  const dataTypes: DataTypeConfig[] = typeRows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    key: String(r.type_key),
    label: String(r.label),
    color: String(r.color),
    icon: String(r.icon),
    description: String(r.description ?? ''),
    isDefault: asBool(r.is_default),
    sortOrder: Number(r.sort_order ?? 0),
  }));

  return { nodes, edges, topics, dataTypes };
}

export async function hydrateDocFromDb(projectId: string, doc: Y.Doc): Promise<void> {
  const row = await queryOne<{ yjs_state: unknown }>(
    'SELECT yjs_state FROM projects WHERE id = ?',
    [projectId],
  );
  const bytes = asBytes(row?.yjs_state);
  if (bytes && bytes.byteLength > 0) {
    Y.applyUpdate(doc, bytes, 'server-hydrate');
    // Ensure data types stay populated if added later
    const data = extractDocData(doc);
    if (data.dataTypes.length === 0) {
      const dbData = await loadProjectDataFromDb(projectId);
      populateDocFromData(doc, { nodes: [], edges: [], topics: [], dataTypes: dbData.dataTypes });
    }
    return;
  }

  const dbData = await loadProjectDataFromDb(projectId);
  populateDocFromData(doc, dbData, true);
  await persistDocToDb(projectId, doc);
}

export async function persistDocToDb(projectId: string, doc: Y.Doc): Promise<void> {
  const state = Y.encodeStateAsUpdate(doc);
  const now = new Date().toISOString();
  await execute('UPDATE projects SET yjs_state = ?, updated_at = ? WHERE id = ?', [
    Buffer.from(state),
    now,
    projectId,
  ]);

  const { nodes, edges } = extractDocData(doc);

  await execute('DELETE FROM flow_nodes WHERE project_id = ?', [projectId]);
  for (const node of nodes) {
    await execute(
      `INSERT INTO flow_nodes (
        id, project_id, kind, data_type_key, name, topic_id, owner_ids,
        year_start, year_end, status, security_level, description,
        data_scale, data_format, tags, attrs, pos_x, pos_y, width, height, parent_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        node.id,
        projectId,
        node.kind,
        node.dataTypeKey ?? null,
        node.name ?? '이름 없음',
        node.topicId ?? null,
        JSON.stringify(node.ownerIds ?? []),
        Number(node.yearStart ?? 1),
        Number(node.yearEnd ?? 5),
        node.status ?? 'PLAN',
        node.securityLevel ?? 'INTERNAL',
        node.description ?? '',
        node.dataScale ?? '',
        node.dataFormat ?? '',
        JSON.stringify(node.tags ?? []),
        JSON.stringify(node.attrs ?? {}),
        Number(node.posX ?? 0),
        Number(node.posY ?? 0),
        node.width ?? null,
        node.height ?? null,
        node.parentId ?? null,
      ],
    );
  }

  await execute('DELETE FROM flow_edges WHERE project_id = ?', [projectId]);
  for (const edge of edges) {
    await execute(
      `INSERT INTO flow_edges (
        id, project_id, source_id, target_id, label, frequency, year_start, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        edge.id,
        projectId,
        edge.sourceId,
        edge.targetId,
        edge.label ?? '',
        edge.frequency ?? 'ONCE',
        Number(edge.yearStart ?? 1),
        edge.note ?? '',
      ],
    );
  }
}
