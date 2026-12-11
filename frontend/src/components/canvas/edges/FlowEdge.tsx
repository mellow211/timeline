import { useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { EDGE_FREQUENCY_META, type FlowEdgeData } from '@timeline/shared';

export interface FlowEdgePropsData extends Record<string, unknown> {
  raw: FlowEdgeData;
  dimmed: boolean;
  highlighted: boolean;
}

export type FlowRFEdge = Edge<FlowEdgePropsData, 'flow'>;

export function FlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
  selected,
}: EdgeProps<FlowRFEdge>) {
  const [hovered, setHovered] = useState(false);

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 12,
  });

  const raw = data?.raw;
  const dimmed = Boolean(data?.dimmed);
  const highlighted = Boolean(data?.highlighted);
  const freqLabel = raw ? EDGE_FREQUENCY_META[raw.frequency]?.label ?? raw.frequency : '';
  const showFull = Boolean(selected || hovered || highlighted);

  const strokeColor = selected
    ? '#2563eb'
    : highlighted
      ? '#f59e0b'
      : hovered
        ? '#334155'
        : '#64748b';

  return (
    <g
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={18}
        style={{
          stroke: strokeColor,
          strokeWidth: selected || highlighted || hovered ? 2.6 : 1.6,
          opacity: dimmed ? 0.14 : 1,
          transition: 'opacity 150ms, stroke 150ms',
          strokeDasharray: raw?.frequency === 'REALTIME' ? '6 4' : undefined,
        }}
      />
      {(raw?.label || freqLabel) && (showFull || !dimmed) && (
        <EdgeLabelRenderer>
          <div
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className={`nodrag nopan pointer-events-auto absolute whitespace-nowrap rounded-full border px-1.5 py-0.5 transition-all ${
              selected
                ? 'border-blue-500 bg-blue-50 text-[10.5px] font-semibold text-blue-700 shadow-md'
                : highlighted || hovered
                  ? 'border-amber-400 bg-amber-50 text-[10.5px] font-semibold text-amber-900 shadow-md'
                  : 'border-slate-200/90 bg-white/95 text-[9.5px] text-slate-600 shadow-xs'
            }`}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              opacity: showFull ? 1 : 0.85,
              zIndex: selected ? 40 : hovered ? 35 : highlighted ? 25 : 1,
              pointerEvents: 'auto',
            }}
          >
            <span>{raw?.label || '흐름'}</span>
            {showFull && freqLabel && (
              <span className="ml-1 rounded bg-white/80 px-1 text-[9px] text-slate-500">
                {freqLabel}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}
