import type { FlowEdgeData, FlowNodeData, ValidationIssue } from './types.js';

/**
 * Returns whether a node is active in a given project year (1..N).
 * When selectedYear is null ("전체"), every node is active.
 */
export function isNodeActiveInYear(node: FlowNodeData, selectedYear: number | null): boolean {
  if (selectedYear === null) return true;
  if (node.kind === 'PLATFORM') return true;
  return node.yearStart <= selectedYear && selectedYear <= node.yearEnd;
}

/**
 * Returns whether an edge is active in a given project year (1..N).
 */
export function isEdgeActiveInYear(
  edge: FlowEdgeData,
  nodeMap: Map<string, FlowNodeData>,
  selectedYear: number | null,
): boolean {
  if (selectedYear === null) return true;
  if (edge.yearStart > selectedYear) return false;
  const source = nodeMap.get(edge.sourceId);
  const target = nodeMap.get(edge.targetId);
  if (!source || !target) return false;
  return isNodeActiveInYear(source, selectedYear) && isNodeActiveInYear(target, selectedYear);
}

/**
 * Computes the complete upstream and downstream node/edge sets for a selected node.
 */
export function getUpstreamDownstream(
  startNodeId: string,
  edges: FlowEdgeData[],
): { nodeIds: Set<string>; edgeIds: Set<string> } {
  const incoming = new Map<string, FlowEdgeData[]>();
  const outgoing = new Map<string, FlowEdgeData[]>();

  for (const edge of edges) {
    const outList = outgoing.get(edge.sourceId) ?? [];
    outList.push(edge);
    outgoing.set(edge.sourceId, outList);

    const inList = incoming.get(edge.targetId) ?? [];
    inList.push(edge);
    incoming.set(edge.targetId, inList);
  }

  const nodeIds = new Set<string>([startNodeId]);
  const edgeIds = new Set<string>();

  const traverse = (adjacency: Map<string, FlowEdgeData[]>, nextKey: (e: FlowEdgeData) => string) => {
    const visited = new Set<string>([startNodeId]);
    const queue = [startNodeId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const connected = adjacency.get(current) ?? [];
      for (const edge of connected) {
        edgeIds.add(edge.id);
        const nextId = nextKey(edge);
        nodeIds.add(nextId);
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push(nextId);
        }
      }
    }
  };

  traverse(incoming, (e) => e.sourceId);
  traverse(outgoing, (e) => e.targetId);

  return { nodeIds, edgeIds };
}

/**
 * Validates the flow graph for common structural issues:
 * - Orphan nodes (no incoming and no outgoing edges)
 * - Derived datasets with no downstream consumer
 * - Used datasets with no upstream source
 * - Year inversions (consumer/edge starts before producer node starts)
 */
export function validateFlowGraph(
  nodes: FlowNodeData[],
  edges: FlowEdgeData[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();

  for (const edge of edges) {
    outDegree.set(edge.sourceId, (outDegree.get(edge.sourceId) ?? 0) + 1);
    inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);

    const source = nodeMap.get(edge.sourceId);
    const target = nodeMap.get(edge.targetId);
    if (!source || !target) continue;
    if (source.kind === 'PLATFORM' || target.kind === 'PLATFORM') continue;

    if (edge.yearStart < source.yearStart) {
      issues.push({
        id: `year-edge-${edge.id}`,
        type: 'YEAR_INVERSION',
        severity: 'warning',
        message: `연차 역전: "${source.name}"(${source.yearStart}차~)보다 흐름(${edge.yearStart}차)이 먼저 시작됩니다.`,
        edgeId: edge.id,
        nodeId: source.id,
      });
    } else if (target.yearEnd < source.yearStart) {
      issues.push({
        id: `year-pair-${edge.id}`,
        type: 'YEAR_INVERSION',
        severity: 'error',
        message: `연차 역전: "${source.name}"(${source.yearStart}차~) 산출 전에 "${target.name}"(~${target.yearEnd}차)이 종료됩니다.`,
        edgeId: edge.id,
        nodeId: target.id,
      });
    }
  }

  for (const node of nodes) {
    if (node.kind === 'PLATFORM') continue;
    const ins = inDegree.get(node.id) ?? 0;
    const outs = outDegree.get(node.id) ?? 0;

    if (ins === 0 && outs === 0) {
      issues.push({
        id: `orphan-${node.id}`,
        type: 'ORPHAN',
        severity: 'warning',
        message: `고아 노드: "${node.name}"에 연결된 입력/산출 흐름이 없습니다.`,
        nodeId: node.id,
      });
      continue;
    }

    if (node.kind === 'DATASET' && node.dataTypeKey === 'derived' && outs === 0) {
      issues.push({
        id: `unused-derived-${node.id}`,
        type: 'UNUSED_DERIVED',
        severity: 'warning',
        message: `사용처 없는 도출 데이터: "${node.name}"을(를) 입력으로 쓰는 연구주제가 없습니다.`,
        nodeId: node.id,
      });
    }

    if (node.kind === 'DATASET' && node.dataTypeKey === 'used' && ins === 0) {
      issues.push({
        id: `unsourced-used-${node.id}`,
        type: 'UNSOURCED_USED',
        severity: 'warning',
        message: `출처 없는 사용 데이터: "${node.name}"의 생성/제공 출처가 연결되지 않았습니다.`,
        nodeId: node.id,
      });
    }
  }

  return issues;
}
