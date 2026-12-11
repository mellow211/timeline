import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { DATA_TYPE_ICON_OPTIONS, type DataTypeConfig } from '@timeline/shared';
import { apiFetch } from '../../api/client';
import { IconByKey } from '../common/IconByKey';

interface DataTypeModalProps {
  projectId: string;
  dataTypes: DataTypeConfig[];
  onClose: () => void;
}

export function DataTypeModal({ projectId, dataTypes, onClose }: DataTypeModalProps) {
  const [key, setKey] = useState('');
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#0891b2');
  const [icon, setIcon] = useState('database');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/projects/${projectId}/data-types`, {
        method: 'POST',
        body: JSON.stringify({ key, label, color, icon, description }),
      });
      setKey('');
      setLabel('');
      setDescription('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleUpdate = async (dt: DataTypeConfig, patch: Partial<DataTypeConfig>) => {
    try {
      await apiFetch(`/api/projects/${projectId}/data-types/${dt.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async (dt: DataTypeConfig) => {
    try {
      await apiFetch(`/api/projects/${projectId}/data-types/${dt.id}`, {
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
          <h2 className="text-sm font-bold text-slate-900">데이터 유형 관리</h2>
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
            {dataTypes.map((dt) => (
              <div
                key={dt.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5"
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white"
                  style={{ backgroundColor: dt.color }}
                >
                  <IconByKey icon={dt.icon} className="h-3.5 w-3.5" />
                </span>
                <input
                  value={dt.label}
                  onChange={(e) => handleUpdate(dt, { label: e.target.value })}
                  className="w-32 rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                />
                <input
                  type="color"
                  value={dt.color}
                  onChange={(e) => handleUpdate(dt, { color: e.target.value })}
                  className="h-7 w-8 cursor-pointer rounded border border-slate-200"
                />
                <select
                  value={dt.icon}
                  onChange={(e) => handleUpdate(dt, { icon: e.target.value })}
                  className="rounded border border-slate-200 px-1.5 py-1 text-[11px]"
                >
                  {DATA_TYPE_ICON_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="ml-auto text-[10px] text-slate-400">{dt.key}</span>
                {!dt.isDefault && (
                  <button
                    onClick={() => handleDelete(dt)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAdd} className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5">
            <div className="mb-2 font-bold text-slate-800">새 데이터 유형 추가</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="키 (예: external_api)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="표시 이름 (예: 외부 연계 데이터)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border border-slate-200"
              />
              <select
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
              >
                {DATA_TYPE_ICON_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="설명 (선택)"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                추가
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
