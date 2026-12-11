import { useState } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import type { FlowEdgeData, FlowNodeData } from '@timeline/shared';
import { apiFetch } from '../../api/client';

export type AiAction =
  | {
      type: 'add_node';
      node: {
        id?: string;
        kind?: 'DATASET' | 'TOPIC';
        dataTypeKey?: string;
        name: string;
        topicId?: string | null;
        ownerIds?: string[];
        yearStart?: number;
        yearEnd?: number;
        status?: 'PLAN' | 'IN_PROGRESS' | 'DONE';
        securityLevel?: 'PUBLIC' | 'INTERNAL' | 'SENSITIVE';
        description?: string;
        dataScale?: string;
        dataFormat?: string;
        tags?: string[];
      };
    }
  | { type: 'update_node'; id: string; patch: Partial<FlowNodeData> }
  | { type: 'delete_node'; id: string }
  | {
      type: 'add_edge';
      edge: {
        sourceId: string;
        targetId: string;
        sourceHandle?: string | null;
        targetHandle?: string | null;
        label?: string;
        frequency?: 'ONCE' | 'PERIODIC' | 'REALTIME';
        yearStart?: number;
        note?: string;
      };
    }
  | { type: 'update_edge'; id: string; patch: Partial<FlowEdgeData> }
  | { type: 'delete_edge'; id: string };

interface AiEditResponse {
  model: string;
  summary: string;
  actions: AiAction[];
}

interface AiEditModalProps {
  projectId: string;
  nodes: FlowNodeData[];
  edges: FlowEdgeData[];
  onApply: (actions: AiAction[]) => Promise<void>;
  onClose: () => void;
}

const EXAMPLE_PROMPTS = [
  "임상데이터 3차년도에 '대사체 분석 데이터' 도출 노드를 추가하고 MI-PI 핵심지표와 연결해줘",
  '모든 노드의 담당자를 비워줘',
  'XAI 가속노화 예측·진단 모델과 임상실증·앱 사용 로그 연결 주기를 실시간으로 바꿔줘',
];

const ACTION_BADGE: Record<AiAction['type'], { label: string; className: string }> = {
  add_node: { label: '노드 추가', className: 'bg-emerald-100 text-emerald-800' },
  update_node: { label: '노드 수정', className: 'bg-blue-100 text-blue-800' },
  delete_node: { label: '노드 삭제', className: 'bg-rose-100 text-rose-800' },
  add_edge: { label: '흐름 추가', className: 'bg-emerald-100 text-emerald-800' },
  update_edge: { label: '흐름 수정', className: 'bg-blue-100 text-blue-800' },
  delete_edge: { label: '흐름 삭제', className: 'bg-rose-100 text-rose-800' },
};

export function AiEditModal({ projectId, nodes, edges, onApply, onClose }: AiEditModalProps) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState<AiEditResponse | null>(null);

  const nodeName = (id: string) => nodes.find((n) => n.id === id)?.name || id;
  const edgeLabel = (id: string) => edges.find((e) => e.id === id)?.label || id;

  const describeAction = (action: AiAction) => {
    switch (action.type) {
      case 'add_node':
        return `${action.node.name} (${action.node.yearStart ?? 1}~${action.node.yearEnd ?? 5}차)`;
      case 'update_node':
        return `${nodeName(action.id)} → ${Object.keys(action.patch).join(', ')}`;
      case 'delete_node':
        return nodeName(action.id);
      case 'add_edge':
        return `${nodeName(action.edge.sourceId)} → ${nodeName(action.edge.targetId)} (${action.edge.label || '흐름'})`;
      case 'update_edge':
        return `${edgeLabel(action.id)} → ${Object.keys(action.patch).join(', ')}`;
      case 'delete_edge':
        return edgeLabel(action.id);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    setPlan(null);
    try {
      const data = await apiFetch<AiEditResponse>(`/api/projects/${projectId}/ai-edit`, {
        method: 'POST',
        body: JSON.stringify({ prompt: prompt.trim() }),
      });
      setPlan(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!plan || plan.actions.length === 0 || applying) return;
    setApplying(true);
    try {
      await onApply(plan.actions);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">AI 흐름도 수정 요청</h2>
              <p className="text-[10.5px] text-slate-500">Gemini 기반 자연어 편집 · 적용 전 미리보기</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <form onSubmit={handleGenerate} className="space-y-2.5">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="예: 임상데이터 3차년도에 '대사체 분석 데이터'를 추가하고, MI-PI 핵심지표와 연결해줘"
              className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed focus:border-violet-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] text-slate-600 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                >
                  {ex.length > 34 ? `${ex.slice(0, 34)}…` : ex}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!prompt.trim() || loading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  변경안 생성 중...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  변경안 미리보기 생성
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 leading-relaxed text-rose-700">
              {error}
            </div>
          )}

          {plan && (
            <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">{plan.summary}</div>
                  <div className="mt-0.5 text-[10.5px] text-slate-500">
                    모델: {plan.model} · 변경 {plan.actions.length}건
                  </div>
                </div>
              </div>

              {plan.actions.length === 0 ? (
                <p className="text-slate-500">적용할 변경 작업이 없습니다.</p>
              ) : (
                <ul className="space-y-1.5">
                  {plan.actions.map((action, idx) => {
                    const badge = ACTION_BADGE[action.type];
                    return (
                      <li
                        key={idx}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                      >
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-slate-700">
                          {describeAction(action)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              {plan.actions.length > 0 && (
                <button
                  onClick={handleApply}
                  disabled={applying}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {applying ? '적용 중...' : `변경 사항 ${plan.actions.length}건 적용하기 (되돌리기 가능)`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
