import type { FlowEdgeData, FlowNodeData, ResearchTopic } from '@timeline/shared';
import {
  SWIMLANE_COL_W,
  SWIMLANE_GRID_X,
  SWIMLANE_HEADER_W,
  SWIMLANE_ITEM_STEP,
  SWIMLANE_MIN_ROW_H,
  SWIMLANE_YEAR_H,
} from '../components/canvas/nodes/SwimlaneGridNode';

/**
 * Arranges nodes dynamically:
 * - Left independent panel: 가속노화 유형 진단 기술 → 3 subtypes
 * - Main swimlane grid with DYNAMIC lane heights so adding 3, 4, 5+ datasets
 *   in any column cleanly expands that lane without overlapping or overflowing.
 */
export async function computeAutoLayout(
  nodes: FlowNodeData[],
  _edges: FlowEdgeData[],
  topics: ResearchTopic[] = [],
  years = 5,
): Promise<Array<{ id: string; posX: number; posY: number; width?: number; height?: number }>> {
  const flowNodes = nodes.filter((n) => n.kind !== 'PLATFORM');
  if (flowNodes.length === 0) return [];

  const diagNodes: FlowNodeData[] = [];
  const laneNodes: FlowNodeData[] = [];

  for (const node of flowNodes) {
    if (node.tags?.includes('연계영역') || node.tags?.includes('시작점')) {
      diagNodes.push(node);
    } else {
      laneNodes.push(node);
    }
  }

  const updates: Array<{ id: string; posX: number; posY: number }> = [];

  // Left diagnostic panel vertical stack
  const diagOrder = (n: FlowNodeData) => (n.id === 'diag-aging-tech' ? 0 : 1);
  diagNodes
    .sort((a, b) => diagOrder(a) - diagOrder(b))
    .forEach((node, idx) => {
      updates.push({
        id: node.id,
        posX: 30,
        posY: idx === 0 ? 78 : 280 + (idx - 1) * 142,
      });
    });

  // Group lane nodes by (laneIdx, colIdx)
  const topicIndexMap = new Map(topics.map((t, i) => [t.id, i]));
  const buckets = new Map<string, FlowNodeData[]>();
  const laneMaxCount = new Array<number>(topics.length).fill(0);

  for (const node of laneNodes) {
    const laneIdx = node.topicId !== null ? topicIndexMap.get(node.topicId) ?? 0 : 0;
    const isExistingCol = node.dataTypeKey === 'existing' || node.tags?.includes('기구축열');
    const colIdx = isExistingCol ? 0 : 1 + Math.max(0, Math.min(years - 1, (node.yearStart || 1) - 1));
    const key = `${laneIdx}:${colIdx}`;
    const list = buckets.get(key) ?? [];
    list.push(node);
    buckets.set(key, list);
    if (laneIdx >= 0 && laneIdx < laneMaxCount.length) {
      laneMaxCount[laneIdx] = Math.max(laneMaxCount[laneIdx], list.length);
    }
  }

  // Compute dynamic row tops & heights
  const rowHeights = laneMaxCount.map((maxCount) =>
    Math.max(SWIMLANE_MIN_ROW_H, maxCount >= 2 ? maxCount * SWIMLANE_ITEM_STEP + 32 : 0),
  );
  const rowTops: number[] = [];
  let cursorY = SWIMLANE_YEAR_H;
  for (let i = 0; i < rowHeights.length; i++) {
    rowTops.push(cursorY);
    cursorY += rowHeights[i];
  }

  // Stack nodes cleanly inside each dynamic lane/column
  for (const [key, list] of buckets) {
    const [laneIdxStr, colIdxStr] = key.split(':');
    const laneIdx = Number(laneIdxStr);
    const colIdx = Number(colIdxStr);

    const colStartX = SWIMLANE_GRID_X + SWIMLANE_HEADER_W + colIdx * SWIMLANE_COL_W;
    const rowTop = rowTops[laneIdx] ?? SWIMLANE_YEAR_H;
    const rowH = rowHeights[laneIdx] ?? SWIMLANE_MIN_ROW_H;
    const totalItemsH = list.length * SWIMLANE_ITEM_STEP - 16;
    const startY = rowTop + Math.max(16, Math.round((rowH - totalItemsH) / 2));

    list.forEach((node, idx) => {
      updates.push({
        id: node.id,
        posX: Math.round(colStartX + (SWIMLANE_COL_W - 220) / 2),
        posY: Math.round(startY + idx * SWIMLANE_ITEM_STEP),
      });
    });
  }

  return updates;
}
