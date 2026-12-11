import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  EDGE_FREQUENCY_META,
  FLOW_STATUS_META,
  SECURITY_LEVEL_META,
  type DataTypeConfig,
  type EdgeFrequency,
  type FlowEdgeData,
  type FlowNodeData,
  type FlowStatus,
  type ProjectMember,
  type ResearchTopic,
  type SecurityLevel,
} from '@timeline/shared';

interface PropertyPanelProps {
  years: number;
  selectedNode: FlowNodeData | null;
  selectedEdge: FlowEdgeData | null;
  nodes: FlowNodeData[];
  topics: ResearchTopic[];
  dataTypes: DataTypeConfig[];
  members: ProjectMember[];
  canEdit: boolean;
  onUpdateNode: (id: string, patch: Partial<FlowNodeData>) => void;
  onDeleteNode: (id: string) => void;
  onUpdateEdge: (id: string, patch: Partial<FlowEdgeData>) => void;
  onDeleteEdge: (id: string) => void;
}

export function PropertyPanel({
  years,
  selectedNode,
  selectedEdge,
  nodes,
  topics,
  dataTypes,
  members,
  canEdit,
  onUpdateNode,
  onDeleteNode,
  onUpdateEdge,
  onDeleteEdge,
}: PropertyPanelProps) {
  const [tagDraft, setTagDraft] = useState('');
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  if (!selectedNode && !selectedEdge) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-700">선택된 요소가 없습니다</p>
        <p className="mt-1 leading-relaxed">
          캔버스에서 노드나 흐름(화살표)을 클릭하면
          <br />
          구조화된 속성을 편집하고 상·하류를 확인할 수 있습니다.
        </p>
      </div>
    );
  }

  if (selectedEdge) {
    const source = nodeMap.get(selectedEdge.sourceId);
    const target = nodeMap.get(selectedEdge.targetId);

    return (
      <div className="space-y-4 p-4 text-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <div className="text-[11px] font-semibold text-blue-600">흐름 (엣지)</div>
            <div className="mt-0.5 text-slate-700">
              {source?.name || '?'} → {target?.name || '?'}
            </div>
          </div>
          {canEdit && (
            <button
              onClick={() => onDeleteEdge(selectedEdge.id)}
              title="흐름 삭제"
              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="grid grid-cols-[1fr_76px] gap-1.5">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-600">출발 노드</span>
              <select
                disabled={!canEdit}
                value={selectedEdge.sourceId}
                onChange={(e) => onUpdateEdge(selectedEdge.id, { sourceId: e.target.value })}
                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              >
                {nodes
                  .filter((n) => n.kind !== 'PLATFORM')
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-600">출발 방향</span>
              <select
                disabled={!canEdit}
                value={selectedEdge.sourceHandle || ''}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, { sourceHandle: e.target.value || null })
                }
                className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px]"
              >
                <option value="">자동</option>
                <option value="right">우</option>
                <option value="left">좌</option>
                <option value="top">상</option>
                <option value="bottom">하</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-[1fr_76px] gap-1.5">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-600">도착 노드</span>
              <select
                disabled={!canEdit}
                value={selectedEdge.targetId}
                onChange={(e) => onUpdateEdge(selectedEdge.id, { targetId: e.target.value })}
                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              >
                {nodes
                  .filter((n) => n.kind !== 'PLATFORM')
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-600">도착 방향</span>
              <select
                disabled={!canEdit}
                value={selectedEdge.targetHandle || ''}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, { targetHandle: e.target.value || null })
                }
                className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px]"
              >
                <option value="">자동</option>
                <option value="left">좌</option>
                <option value="right">우</option>
                <option value="top">상</option>
                <option value="bottom">하</option>
              </select>
            </label>
          </div>
        </div>

        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">흐름 설명</span>
          <input
            disabled={!canEdit}
            value={selectedEdge.label}
            onChange={(e) => onUpdateEdge(selectedEdge.id, { label: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
            placeholder="예: 학습 데이터 입력, API 연동"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">주기</span>
            <select
              disabled={!canEdit}
              value={selectedEdge.frequency}
              onChange={(e) =>
                onUpdateEdge(selectedEdge.id, { frequency: e.target.value as EdgeFrequency })
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
            >
              {(Object.keys(EDGE_FREQUENCY_META) as EdgeFrequency[]).map((key) => (
                <option key={key} value={key}>
                  {EDGE_FREQUENCY_META[key].label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">시작 연차</span>
            <select
              disabled={!canEdit}
              value={selectedEdge.yearStart}
              onChange={(e) =>
                onUpdateEdge(selectedEdge.id, { yearStart: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
            >
              {Array.from({ length: years }, (_, i) => i + 1).map((y) => (
                <option key={y} value={y}>
                  {y}차년도
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">비고</span>
          <textarea
            disabled={!canEdit}
            rows={4}
            value={selectedEdge.note}
            onChange={(e) => onUpdateEdge(selectedEdge.id, { note: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
            placeholder="전송 방식, 주기 상세, 협의 사항 등"
          />
        </label>
      </div>
    );
  }

  const node = selectedNode!;
  const toggleOwner = (userId: string) => {
    const current = node.ownerIds ?? [];
    const next = current.includes(userId)
      ? current.filter((id) => id !== userId)
      : [...current, userId];
    onUpdateNode(node.id, { ownerIds: next });
  };

  const addTag = () => {
    const clean = tagDraft.trim().replace(/^#/, '');
    if (!clean) return;
    const current = node.tags ?? [];
    if (!current.includes(clean)) {
      onUpdateNode(node.id, { tags: [...current, clean] });
    }
    setTagDraft('');
  };

  const removeTag = (tag: string) => {
    onUpdateNode(node.id, { tags: (node.tags ?? []).filter((t) => t !== tag) });
  };

  return (
    <div className="space-y-3.5 p-4 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
          {node.kind === 'PLATFORM' ? '플랫폼 영역' : node.kind === 'TOPIC' ? '연구주제' : '데이터'}
        </span>
        {canEdit && (
          <button
            onClick={() => onDeleteNode(node.id)}
            title="노드 삭제"
            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <label className="block">
        <span className="mb-1 block font-semibold text-slate-700">이름</span>
        <input
          disabled={!canEdit}
          value={node.name}
          onChange={(e) => onUpdateNode(node.id, { name: e.target.value })}
          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
        />
      </label>

      {node.kind === 'DATASET' && (
        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">데이터 유형</span>
          <select
            disabled={!canEdit}
            value={node.dataTypeKey || ''}
            onChange={(e) => onUpdateNode(node.id, { dataTypeKey: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
          >
            {dataTypes.map((dt) => (
              <option key={dt.key} value={dt.key}>
                {dt.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {node.kind !== 'PLATFORM' && (
        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">소속 연구주제</span>
          <select
            disabled={!canEdit}
            value={node.topicId || ''}
            onChange={(e) => onUpdateNode(node.id, { topicId: e.target.value || null })}
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
          >
            <option value="">미지정 (공통)</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div>
        <span className="mb-1 block font-semibold text-slate-700">담당자 (복수 선택)</span>
        <div className="flex flex-wrap gap-1.5">
          {members.map((m) => {
            const active = (node.ownerIds ?? []).includes(m.userId);
            return (
              <button
                key={m.userId}
                type="button"
                disabled={!canEdit}
                onClick={() => toggleOwner(m.userId)}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: m.user.avatarColor }}
                />
                {m.user.name.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">시작 연차</span>
          <select
            disabled={!canEdit}
            value={node.yearStart}
            onChange={(e) => {
              const start = Number(e.target.value);
              onUpdateNode(node.id, {
                yearStart: start,
                yearEnd: Math.max(start, node.yearEnd),
              });
            }}
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
          >
            {Array.from({ length: years }, (_, i) => i + 1).map((y) => (
              <option key={y} value={y}>
                {y}차년도
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">종료 연차</span>
          <select
            disabled={!canEdit}
            value={node.yearEnd}
            onChange={(e) => {
              const end = Number(e.target.value);
              onUpdateNode(node.id, {
                yearEnd: Math.max(node.yearStart, end),
              });
            }}
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
          >
            {Array.from({ length: years }, (_, i) => i + 1).map((y) => (
              <option key={y} value={y} disabled={y < node.yearStart}>
                {y}차년도
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">상태</span>
          <select
            disabled={!canEdit}
            value={node.status}
            onChange={(e) => onUpdateNode(node.id, { status: e.target.value as FlowStatus })}
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
          >
            {(Object.keys(FLOW_STATUS_META) as FlowStatus[]).map((k) => (
              <option key={k} value={k}>
                {FLOW_STATUS_META[k].label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-semibold text-slate-700">보안등급</span>
          <select
            disabled={!canEdit}
            value={node.securityLevel}
            onChange={(e) =>
              onUpdateNode(node.id, { securityLevel: e.target.value as SecurityLevel })
            }
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
          >
            {(Object.keys(SECURITY_LEVEL_META) as SecurityLevel[]).map((k) => (
              <option key={k} value={k}>
                {SECURITY_LEVEL_META[k].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {node.kind === 'DATASET' && (
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">데이터 규모</span>
            <input
              disabled={!canEdit}
              value={node.dataScale || ''}
              onChange={(e) => onUpdateNode(node.id, { dataScale: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              placeholder="예: 120GB"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">형식</span>
            <input
              disabled={!canEdit}
              value={node.dataFormat || ''}
              onChange={(e) => onUpdateNode(node.id, { dataFormat: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              placeholder="예: Parquet"
            />
          </label>
        </div>
      )}

      <label className="block">
        <span className="mb-1 block font-semibold text-slate-700">설명</span>
        <textarea
          disabled={!canEdit}
          rows={3}
          value={node.description || ''}
          onChange={(e) => onUpdateNode(node.id, { description: e.target.value })}
          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
          placeholder="데이터 출처, 처리 방식, 산출 내용"
        />
      </label>

      <div>
        <span className="mb-1 block font-semibold text-slate-700">태그</span>
        <div className="mb-1.5 flex flex-wrap gap-1">
          {(node.tags ?? []).map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
            >
              #{tag}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        {canEdit && (
          <div className="flex gap-1.5">
            <input
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag();
                }
              }}
              className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
              placeholder="태그 입력 후 Enter"
            />
            <button
              type="button"
              onClick={addTag}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
            >
              추가
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
