import { useEffect, useState } from 'react';
import { GitCompareArrows, History, RotateCcw, Save, X } from 'lucide-react';
import type { SnapshotDiff, SnapshotSummary } from '@timeline/shared';
import { apiFetch } from '../../api/client';

interface SnapshotModalProps {
  projectId: string;
  canEdit: boolean;
  onClose: () => void;
}

export function SnapshotModal({ projectId, canEdit, onClose }: SnapshotModalProps) {
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [diffFrom, setDiffFrom] = useState('');
  const [diffTo, setDiffTo] = useState('current');
  const [diff, setDiff] = useState<SnapshotDiff | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ snapshots: SnapshotSummary[] }>(
        `/api/projects/${projectId}/snapshots`,
      );
      setSnapshots(data.snapshots);
      if (data.snapshots.length > 0 && !diffFrom) {
        setDiffFrom(data.snapshots[0].id);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [projectId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/projects/${projectId}/snapshots`, {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), description: description.trim() }),
      });
      setName('');
      setDescription('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCompare = async () => {
    if (!diffFrom) return;
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch<{ diff: SnapshotDiff }>(
        `/api/projects/${projectId}/snapshots/diff?from=${encodeURIComponent(diffFrom)}&to=${encodeURIComponent(diffTo)}`,
      );
      setDiff(data.diff);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (snap: SnapshotSummary) => {
    if (!confirm(`"${snap.name}" 버전으로 복원하시겠습니까? 현재 접속한 모든 팀원의 화면에 즉시 반영됩니다.`)) {
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/projects/${projectId}/snapshots/${snap.id}/restore`, {
        method: 'POST',
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">버전 관리 (스냅샷 · 비교 · 복원)</h2>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {error}
            </div>
          )}

          {canEdit && (
            <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="mb-2 font-bold text-slate-800">새 스냅샷 저장</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 1차 회의 후 확정안"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="메모 (선택)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!name.trim() || busy}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                현재 상태 저장
              </button>
            </form>
          )}

          <div>
            <div className="mb-2 font-bold text-slate-800">저장된 스냅샷 ({snapshots.length})</div>
            {loading ? (
              <p className="text-slate-400">불러오는 중...</p>
            ) : snapshots.length === 0 ? (
              <p className="text-slate-400">저장된 스냅샷이 없습니다.</p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {snapshots.map((snap) => (
                  <div key={snap.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800">{snap.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        노드 {snap.nodeCount} · 흐름 {snap.edgeCount} · {snap.createdByName.split(' ')[0]} ·{' '}
                        {new Date(snap.createdAt).toLocaleString('ko-KR')}
                      </div>
                      {snap.description && (
                        <div className="mt-0.5 text-[11px] text-slate-500">{snap.description}</div>
                      )}
                    </div>
                    {canEdit && (
                      <button
                        onClick={() => handleRestore(snap)}
                        disabled={busy}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <RotateCcw className="h-3 w-3" />
                        복원
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {snapshots.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 font-bold text-slate-800">
                <GitCompareArrows className="h-4 w-4 text-slate-600" />
                버전 비교
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={diffFrom}
                  onChange={(e) => setDiffFrom(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                >
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <span className="text-slate-400">→</span>
                <select
                  value={diffTo}
                  onChange={(e) => setDiffTo(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                >
                  <option value="current">현재 상태</option>
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleCompare}
                  disabled={busy}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  비교하기
                </button>
              </div>

              {diff && (
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-emerald-50 p-2.5">
                    <div className="font-bold text-emerald-800">
                      추가 (+{diff.addedNodes.length} 노드 / +{diff.addedEdges.length} 흐름)
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-emerald-700">
                      {diff.addedNodes.map((n) => (
                        <li key={n.id}>• {n.name}</li>
                      ))}
                      {diff.addedEdges.map((e) => (
                        <li key={e.id}>→ {e.label || '(흐름)'}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg bg-amber-50 p-2.5">
                    <div className="font-bold text-amber-800">
                      수정 ({diff.modifiedNodes.length} 노드 / {diff.modifiedEdges.length} 흐름)
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-amber-700">
                      {diff.modifiedNodes.map((n) => (
                        <li key={n.id}>
                          • {n.name} ({n.fields.join(', ')})
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg bg-rose-50 p-2.5">
                    <div className="font-bold text-rose-800">
                      삭제 (-{diff.removedNodes.length} 노드 / -{diff.removedEdges.length} 흐름)
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-rose-700">
                      {diff.removedNodes.map((n) => (
                        <li key={n.id}>• {n.name}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
