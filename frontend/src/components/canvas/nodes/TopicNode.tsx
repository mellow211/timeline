import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { FlaskConical, MessageSquare } from 'lucide-react';
import { FLOW_STATUS_META, type FlowNodeData, type UserSummary } from '@timeline/shared';

export interface TopicNodePropsData extends Record<string, unknown> {
  raw: FlowNodeData;
  topicColor: string;
  owners: UserSummary[];
  dimmed: boolean;
  highlighted: boolean;
  commentCount: number;
  remoteSelectors: Array<{ name: string; color: string }>;
}

export type TopicRFNode = Node<TopicNodePropsData, 'topic'>;

export function TopicNode({ data, selected }: NodeProps<TopicRFNode>) {
  const { raw, topicColor, owners, dimmed, highlighted, commentCount, remoteSelectors } = data;
  const statusMeta = FLOW_STATUS_META[raw.status] ?? FLOW_STATUS_META.PLAN;

  return (
    <div
      className={`relative w-[236px] rounded-xl border-2 bg-white shadow-sm transition-all ${
        selected
          ? 'ring-2 ring-blue-500/40 shadow-md'
          : highlighted
            ? 'ring-2 ring-amber-400/70 shadow-md'
            : 'hover:shadow-md'
      }`}
      style={{
        borderColor: selected ? '#2563eb' : topicColor,
        opacity: dimmed ? 0.2 : 1,
      }}
    >
      <Handle id="left" type="source" position={Position.Left} />
      <Handle id="right" type="source" position={Position.Right} />
      <Handle id="top" type="source" position={Position.Top} />
      <Handle id="bottom" type="source" position={Position.Bottom} />

      {remoteSelectors.length > 0 && (
        <div className="absolute -top-5 left-0 flex gap-1">
          {remoteSelectors.map((sel, i) => (
            <span
              key={`${sel.name}-${i}`}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-white shadow-sm"
              style={{ backgroundColor: sel.color }}
            >
              {sel.name.split(' ')[0]}
            </span>
          ))}
        </div>
      )}

      <div
        className="flex items-center gap-1.5 rounded-t-[10px] px-3 py-1.5 text-[11px] font-semibold text-white"
        style={{ backgroundColor: topicColor }}
      >
        <FlaskConical className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">연구주제</span>
        <span className="ml-auto rounded bg-white/20 px-1.5 py-0.5 text-[10px]">
          {raw.yearStart}~{raw.yearEnd}차
        </span>
      </div>

      <div className="p-3">
        <div className="text-[13px] font-bold leading-snug text-slate-900">{raw.name}</div>
        {raw.description && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
            {raw.description}
          </p>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center -space-x-1.5">
            {owners.slice(0, 4).map((o) => (
              <span
                key={o.id}
                title={o.name}
                className="flex h-5 w-5 items-center justify-center rounded-full border border-white text-[10px] font-bold text-white"
                style={{ backgroundColor: o.avatarColor }}
              >
                {o.name.slice(0, 1)}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {commentCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                <MessageSquare className="h-3 w-3" />
                {commentCount}
              </span>
            )}
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
              style={{ color: statusMeta.color, backgroundColor: statusMeta.bg }}
            >
              {statusMeta.label}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
