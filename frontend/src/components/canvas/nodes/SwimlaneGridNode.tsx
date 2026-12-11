import type { Node, NodeProps } from '@xyflow/react';
import type { FlowNodeData, ResearchTopic } from '@timeline/shared';

export const DIAG_PANEL_W = 282;
export const DIAG_PANEL_GAP = 24;

export const SWIMLANE_GRID_X = DIAG_PANEL_W + DIAG_PANEL_GAP; // 306
export const SWIMLANE_GRID_Y = 0;

export const SWIMLANE_HEADER_W = 156;
export const SWIMLANE_COL_W = 310;
export const SWIMLANE_MIN_ROW_H = 260;
export const SWIMLANE_YEAR_H = 48;
export const SWIMLANE_ITEM_STEP = 148;

export interface LaneMetrics {
  rowHeights: number[];
  rowTops: number[];
  totalGridH: number;
}

/**
 * Computes dynamic height per topic swimlane so lanes automatically expand
 * whenever multiple datasets are added to the same lane / column.
 */
export function computeLaneMetrics(
  topics: ResearchTopic[],
  nodes: FlowNodeData[],
  years: number,
): LaneMetrics {
  const rowHeights: number[] = [];
  const rowTops: number[] = [];
  let cursor = SWIMLANE_YEAR_H;

  for (const topic of topics) {
    const laneNodes = nodes.filter(
      (n) =>
        n.kind !== 'PLATFORM' &&
        n.topicId === topic.id &&
        !n.tags?.includes('연계영역') &&
        !n.tags?.includes('시작점'),
    );

    const colCounts = new Map<number, number>();
    let maxBottomRelative = 0;

    for (const node of laneNodes) {
      const isExistingCol = node.dataTypeKey === 'existing' || node.tags?.includes('기구축열');
      const colIdx = isExistingCol
        ? 0
        : 1 + Math.max(0, Math.min(years - 1, (node.yearStart || 1) - 1));
      colCounts.set(colIdx, (colCounts.get(colIdx) ?? 0) + 1);

      const relBottom = node.posY - cursor + 116;
      if (Number.isFinite(relBottom) && relBottom > maxBottomRelative) {
        maxBottomRelative = relBottom;
      }
    }

    const maxInCol = Math.max(0, ...colCounts.values());
    const neededFromCount = maxInCol >= 2 ? maxInCol * SWIMLANE_ITEM_STEP + 32 : 0;
    const height = Math.max(SWIMLANE_MIN_ROW_H, neededFromCount, Math.ceil(maxBottomRelative + 28));

    rowTops.push(cursor);
    rowHeights.push(height);
    cursor += height;
  }

  return {
    rowHeights,
    rowTops,
    totalGridH: Math.max(SWIMLANE_YEAR_H + SWIMLANE_MIN_ROW_H, cursor),
  };
}

export interface SwimlaneGridData extends Record<string, unknown> {
  topics: ResearchTopic[];
  years: number;
  periodStart: number;
  selectedYear: number | null;
  rowHeights: number[];
  rowTops: number[];
  totalGridH: number;
}

export type SwimlaneGridRFNode = Node<SwimlaneGridData, 'swimlaneGrid'>;

export function SwimlaneGridNode({ data }: NodeProps<SwimlaneGridRFNode>) {
  const { topics, years, periodStart, selectedYear, rowHeights, rowTops, totalGridH } = data;
  const totalCols = 1 + years;
  const gridW = SWIMLANE_HEADER_W + totalCols * SWIMLANE_COL_W;
  const gridH = totalGridH;
  const totalW = SWIMLANE_GRID_X + gridW;

  return (
    <div className="relative" style={{ width: totalW, height: gridH, pointerEvents: 'none' }}>
      {/* Left Independent Panel: 가속노화 유형 진단 기술과 연계 */}
      <div
        className="absolute overflow-hidden rounded-2xl border-2 border-indigo-200 bg-indigo-50/45 shadow-xs"
        style={{
          left: 0,
          top: 0,
          width: DIAG_PANEL_W,
          height: gridH,
        }}
      >
        <div className="flex h-12 flex-col justify-center border-b border-indigo-200 bg-indigo-700 px-3.5 text-white">
          <div className="text-[11.5px] font-extrabold tracking-tight">
            가속노화 유형 진단 기술과 연계
          </div>
          <div className="text-[10px] text-indigo-200">
            유형 진단 → 3대 유형 분류 (독립 영역)
          </div>
        </div>
        <div className="px-3 pt-[208px] text-[10px] font-bold uppercase tracking-wide text-indigo-500">
          분류 결과 (3가지 유형)
        </div>
      </div>

      {/* Main Swimlane Grid: 연구주제 | 기구축 | 1차 | 2차 | 3차 | 4차 | 5차 */}
      <div
        className="absolute overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm"
        style={{
          left: SWIMLANE_GRID_X,
          top: 0,
          width: gridW,
          height: gridH,
        }}
      >
        {/* Top-left corner header */}
        <div
          className="absolute left-0 top-0 flex items-center justify-center border-b border-r border-slate-200 bg-slate-800 text-[11px] font-bold text-white"
          style={{ width: SWIMLANE_HEADER_W, height: SWIMLANE_YEAR_H }}
        >
          연구주제 / 구분
        </div>

        {/* Column 0: 기구축 */}
        <div
          className="absolute top-0 flex items-center justify-center border-b border-r border-slate-300 bg-slate-700 text-xs font-bold text-white"
          style={{
            left: SWIMLANE_HEADER_W,
            width: SWIMLANE_COL_W,
            height: SWIMLANE_YEAR_H,
          }}
        >
          기구축 데이터
        </div>
        <div
          className="absolute border-r border-slate-300 bg-slate-100/60"
          style={{
            left: SWIMLANE_HEADER_W,
            top: SWIMLANE_YEAR_H,
            width: SWIMLANE_COL_W,
            height: gridH - SWIMLANE_YEAR_H,
          }}
        />

        {/* Columns 1..years: 1차년도 ~ 5차년도 */}
        {Array.from({ length: years }, (_, i) => {
          const year = i + 1;
          const active = selectedYear === year;
          const left = SWIMLANE_HEADER_W + (i + 1) * SWIMLANE_COL_W;
          return (
            <div key={year}>
              <div
                className={`absolute top-0 flex items-center justify-center gap-1.5 border-b border-r border-slate-200 text-xs font-bold transition-colors ${
                  active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
                style={{ left, width: SWIMLANE_COL_W, height: SWIMLANE_YEAR_H }}
              >
                <span>{year}차년도</span>
                <span className={`text-[11px] font-medium ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                  ({periodStart + i})
                </span>
              </div>
              <div
                className={`absolute border-r border-dashed ${
                  active
                    ? 'border-blue-200 bg-blue-50/30'
                    : i % 2 === 1
                      ? 'border-slate-200 bg-slate-50/40'
                      : 'border-slate-200'
                }`}
                style={{
                  left,
                  top: SWIMLANE_YEAR_H,
                  width: SWIMLANE_COL_W,
                  height: gridH - SWIMLANE_YEAR_H,
                }}
              />
            </div>
          );
        })}

        {/* Horizontal topic swimlanes (dynamic heights!) */}
        {topics.map((topic, idx) => {
          const top = rowTops[idx] ?? SWIMLANE_YEAR_H + idx * SWIMLANE_MIN_ROW_H;
          const height = rowHeights[idx] ?? SWIMLANE_MIN_ROW_H;
          return (
            <div
              key={topic.id}
              className="absolute left-0 right-0 flex border-b border-slate-200 transition-all duration-150"
              style={{ top, height }}
            >
              <div
                className="flex shrink-0 flex-col justify-center gap-1 border-r border-slate-200 px-3.5"
                style={{
                  width: SWIMLANE_HEADER_W,
                  backgroundColor: `${topic.color}12`,
                  borderLeft: `6px solid ${topic.color}`,
                }}
              >
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Lane {idx + 1}
                </div>
                <div
                  className="text-[13.5px] font-extrabold leading-tight"
                  style={{ color: topic.color }}
                >
                  {topic.name}
                </div>
                {topic.description && (
                  <div className="line-clamp-3 text-[10px] leading-snug text-slate-500">
                    {topic.description}
                  </div>
                )}
              </div>

              <div
                className="flex-1"
                style={{
                  backgroundColor: idx % 2 === 0 ? `${topic.color}04` : `${topic.color}08`,
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
