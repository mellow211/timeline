import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { Cloud, GripHorizontal } from 'lucide-react';
import type { FlowNodeData } from '@timeline/shared';

export interface PlatformNodePropsData extends Record<string, unknown> {
  raw: FlowNodeData;
  canEdit: boolean;
  onResizeEnd?: (width: number, height: number) => void;
}

export type PlatformRFNode = Node<PlatformNodePropsData, 'platform'>;

export function PlatformNode({ data, selected }: NodeProps<PlatformRFNode>) {
  const { raw, canEdit, onResizeEnd } = data;

  return (
    <div
      className={`relative h-full w-full rounded-2xl border-2 border-dashed transition-colors ${
        selected
          ? 'border-blue-500 bg-blue-50/35'
          : 'border-slate-300 bg-slate-100/45'
      }`}
      style={{ pointerEvents: 'none' }}
    >
      <NodeResizer
        isVisible={Boolean(selected && canEdit)}
        minWidth={400}
        minHeight={260}
        lineClassName="!border-blue-400 !pointer-events-auto"
        handleClassName="!h-3 !w-3 !rounded-sm !bg-blue-600 !border-white !pointer-events-auto"
        onResizeEnd={(_event, params) => {
          onResizeEnd?.(params.width, params.height);
        }}
      />
      <div
        className="platform-drag-handle flex items-center gap-2 rounded-t-2xl border-b border-dashed border-slate-300/80 bg-white/85 px-4 py-2.5 cursor-grab active:cursor-grabbing"
        style={{ pointerEvents: 'auto' }}
      >
        <GripHorizontal className="h-4 w-4 text-slate-400 shrink-0" />
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-800 text-white shrink-0">
          <Cloud className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <div className="truncate text-xs font-bold tracking-tight text-slate-800">{raw.name}</div>
          {raw.description && (
            <div className="truncate text-[11px] text-slate-500">{raw.description}</div>
          )}
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-medium text-slate-600">
          {raw.yearStart}~{raw.yearEnd}차년도
        </span>
      </div>
    </div>
  );
}
