import * as Y from 'yjs';
import type { FlowEdgeData, FlowNodeData, SnapshotDiff } from '@timeline/shared';
import { extractDocData } from '../ws/persistence.js';

const NODE_COMPARE_FIELDS: Array<keyof FlowNodeData> = [
  'name',
  'kind',
  'dataTypeKey',
  'topicId',
  'yearStart',
  'yearEnd',
  'status',
  'securityLevel',
  'description',
  'dataScale',
  'dataFormat',
];

const EDGE_COMPARE_FIELDS: Array<keyof FlowEdgeData> = [
  'sourceId',
  'targetId',
  'label',
  'frequency',
  'yearStart',
  'note',
];

function decodeState(state: Uint8Array) {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const data = extractDocData(doc);
  doc.destroy();
  return data;
}

export function computeSnapshotDiff(
  fromMeta: { id: string; name: string },
  fromState: Uint8Array,
  toMeta: { id: string; name: string },
  toState: Uint8Array,
): SnapshotDiff {
  const fromData = decodeState(fromState);
  const toData = decodeState(toState);

  const fromNodes = new Map(fromData.nodes.map((n) => [n.id, n]));
  const toNodes = new Map(toData.nodes.map((n) => [n.id, n]));
  const fromEdges = new Map(fromData.edges.map((e) => [e.id, e]));
  const toEdges = new Map(toData.edges.map((e) => [e.id, e]));

  const addedNodes: SnapshotDiff['addedNodes'] = [];
  const removedNodes: SnapshotDiff['removedNodes'] = [];
  const modifiedNodes: SnapshotDiff['modifiedNodes'] = [];

  for (const [id, node] of toNodes) {
    const prev = fromNodes.get(id);
    if (!prev) {
      addedNodes.push({ id, name: node.name, kind: node.kind });
      continue;
    }
    const fields = NODE_COMPARE_FIELDS.filter(
      (field) => JSON.stringify(prev[field] ?? null) !== JSON.stringify(node[field] ?? null),
    );
    if (JSON.stringify(prev.ownerIds ?? []) !== JSON.stringify(node.ownerIds ?? [])) {
      fields.push('ownerIds');
    }
    if (JSON.stringify(prev.tags ?? []) !== JSON.stringify(node.tags ?? [])) {
      fields.push('tags');
    }
    if (fields.length > 0) {
      modifiedNodes.push({ id, name: node.name, fields });
    }
  }

  for (const [id, node] of fromNodes) {
    if (!toNodes.has(id)) {
      removedNodes.push({ id, name: node.name, kind: node.kind });
    }
  }

  const addedEdges: SnapshotDiff['addedEdges'] = [];
  const removedEdges: SnapshotDiff['removedEdges'] = [];
  const modifiedEdges: SnapshotDiff['modifiedEdges'] = [];

  for (const [id, edge] of toEdges) {
    const prev = fromEdges.get(id);
    if (!prev) {
      addedEdges.push({
        id,
        sourceId: edge.sourceId,
        targetId: edge.targetId,
        label: edge.label,
      });
      continue;
    }
    const fields = EDGE_COMPARE_FIELDS.filter(
      (field) => JSON.stringify(prev[field] ?? null) !== JSON.stringify(edge[field] ?? null),
    );
    if (fields.length > 0) {
      modifiedEdges.push({ id, label: edge.label || '(무제 흐름)', fields });
    }
  }

  for (const [id, edge] of fromEdges) {
    if (!toEdges.has(id)) {
      removedEdges.push({
        id,
        sourceId: edge.sourceId,
        targetId: edge.targetId,
        label: edge.label,
      });
    }
  }

  return {
    from: fromMeta,
    to: toMeta,
    addedNodes,
    removedNodes,
    modifiedNodes,
    addedEdges,
    removedEdges,
    modifiedEdges,
  };
}
