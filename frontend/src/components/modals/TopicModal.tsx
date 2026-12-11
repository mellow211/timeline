import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { TOPIC_COLORS, type ResearchTopic } from '@timeline/shared';
import { apiFetch } from '../../api/client';

interface TopicModalProps {
  projectId: string;
  topics: ResearchTopic[];
  canEdit: boolean;
  onClose: () => void;
}

export function TopicModal({ projectId, topics, canEdit, onClose }: TopicModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(TOPIC_COLORS[topics.length % TOPIC_COLORS.length]);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError('');
    setBusy(true);
    try {
      await apiFetch(`/api/projects/${projectId}/topics`, {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), color, description: description.trim() }),
      });
      setName('');
      setDescription('');
      setColor(TOPIC_COLORS[(topics.length + 1) % TOPIC_COLORS.length]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (topic: ResearchTopic, patch: Partial<ResearchTopic>) => {
    setError('');
    try {
      await apiFetch(`/api/projects/${projectId}/topics/${topic.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async (topic: ResearchTopic) => {
    if (!confirm(`"${topic.name}" 연구주제를 삭제하시겠습니까?`)) return;
    setError('');
    try {
      await apiFetch(`/api/projects/${projectId}/topics/${topic.id}`, {
        method: 'DELETE',
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">연구주제 관리</h2>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-2">
            {topics.map((topic) => (
              <div
                key={topic.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3"
                style={{ borderLeftWidth: '4px', borderLeftColor: topic.color }}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!canEdit}
                    value={topic.color}
                    onChange={(e) => handleUpdate(topic, { color: e.target.value })}
                    className="h-7 w-8 cursor-pointer rounded border border-slate-200 disabled:cursor-default"
                  />
                  <input
                    disabled={!canEdit}
                    defaultValue={topic.name}
                    onBlur={(e) => {
                      const next = e.target.value.trim();
                      if (next && next !== topic.name) {
                        void handleUpdate(topic, { name: next });
                      }
                    }}
                    className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs font-bold focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
                  />
                  {canEdit && (
                    <button
                      onClick={() => handleDelete(topic)}
                      title="연구주제 삭제"
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <input
                  disabled={!canEdit}
                  defaultValue={topic.description}
                  placeholder="연구주제 설명 (선택)"
                  onBlur={(e) => {
                    const next = e.target.value.trim();
                    if (next !== topic.description) {
                      void handleUpdate(topic, { description: next });
                    }
                  }}
                  className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-600 focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
                />
              </div>
            ))}
          </div>

          {canEdit && (
            <form
              onSubmit={handleAdd}
              className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5"
            >
              <div className="mb-2 font-bold text-slate-800">새 연구주제 추가</div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                />
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="주제명 (예: 대사체 분석)"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="설명 (선택)"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!name.trim() || busy}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  추가
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
