import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { AlertTriangle, MessageSquare, ShieldAlert } from 'lucide-react';
import {
  FLOW_STATUS_META,
  SECURITY_LEVEL_META,
  type DataTypeConfig,
  type FlowNodeData,
  type UserSummary,
} from '@timeline/shared';
import { IconByKey } from '../../common/IconByKey';

export interface DatasetNodePropsData extends Record<string, unknown> {
  raw: FlowNodeData;
  dataType: DataTypeConfig | null;
  topicName: string | null;
  owners: UserSummary[];
  dimmed: boolean;
  highlighted: boolean;
  commentCount: number;
  hasWarning: boolean;
  remoteSelectors: Array<{ name: string; color: string }>;
}

export type DatasetRFNode = Node<DatasetNodePropsData, 'dataset'>;

export function DatasetNode({ data, selected }: NodeProps<DatasetRFNode>) {
  const {
    raw,
    dataType,
    topicName,
    owners,
    dimmed,
    highlighted,
    commentCount,
    hasWarning,
    remoteSelectors,
  } = data;

  const accent = dataType?.color || '#475569';
  const statusMeta = FLOW_STATUS_META[raw.status] ?? FLOW_STATUS_META.PLAN;
  const securityMeta = SECURITY_LEVEL_META[raw.securityLevel] ?? SECURITY_LEVEL_META.INTERNAL;

  return (
    <div
      className={`relative w-[220px] rounded-xl border bg-white shadow-sm transition-all ${
        selected
          ? 'ring-2 ring-blue-500/45 shadow-md'
          : highlighted
            ? 'ring-2 ring-amber-400/75 shadow-md'
            : 'hover:shadow-md'
      }`}
      style={{
        borderColor: selected ? '#2563eb' : accent,
        borderLeftWidth: '4px',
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

      <div className="p-2.5">
        <div className="flex items-center gap-1.5">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-white"
            style={{ backgroundColor: accent }}
          >
            <IconByKey icon={dataType?.icon || 'database'} className="h-3 w-3" />
          </span>
          <span className="truncate text-[10px] font-semibold" style={{ color: accent }}>
            {dataType?.label || '데이터'}
          </span>
          <span className="ml-auto flex items-center gap-1">
            {hasWarning && (
              <span title="검증 경고 있음" className="text-amber-500">
                <AlertTriangle className="h-3.5 w-3.5" />
              </span>
            )}
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              {raw.yearStart === raw.yearEnd ? `${raw.yearStart}차` : `${raw.yearStart}~${raw.yearEnd}차`}
            </span>
          </span>
        </div>

        <div className="mt-1.5 text-[12.5px] font-bold leading-snug text-slate-900">
          {raw.name}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-1">
          {topicName && (
            <span className="max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              {topicName.split(':')[0]}
            </span>
          )}
          {raw.securityLevel === 'SENSITIVE' && (
            <span
              className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold"
              style={{ color: securityMeta.color, backgroundColor: securityMeta.bg }}
            >
              <ShieldAlert className="h-2.5 w-2.5" />
              민감
            </span>
          )}
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-medium"
            style={{ color: statusMeta.color, backgroundColor: statusMeta.bg }}
          >
            {statusMeta.label}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5">
          <div className="flex items-center -space-x-1">
            {owners.slice(0, 3).map((o) => (
              <span
                key={o.id}
                title={o.name}
                className="flex h-4.5 w-4.5 items-center justify-center rounded-full border border-white text-[9px] font-bold text-white"
                style={{ backgroundColor: o.avatarColor }}
              >
                {o.name.slice(0, 1)}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            {raw.dataScale && <span>{raw.dataScale}</span>}
            {commentCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1 py-0.5 font-medium text-slate-600">
                <MessageSquare className="h-2.5 w-2.5" />
                {commentCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
