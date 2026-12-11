import { Cloud, FlaskConical, Settings2 } from 'lucide-react';
import type { DataTypeConfig, ResearchTopic } from '@timeline/shared';
import { IconByKey } from '../common/IconByKey';
import { useEditorStore } from '../../store/useEditorStore';

interface LeftPaletteProps {
  topics: ResearchTopic[];
  dataTypes: DataTypeConfig[];
  canEdit: boolean;
  isOwner: boolean;
}

export function LeftPalette({ topics, dataTypes, canEdit, isOwner }: LeftPaletteProps) {
  const setActiveModal = useEditorStore((s) => s.setActiveModal);

  const onDragStart = (
    event: React.DragEvent,
    payload: {
      kind: 'PLATFORM' | 'TOPIC' | 'DATASET';
      dataTypeKey?: string;
      topicId?: string;
      label?: string;
    },
  ) => {
    event.dataTransfer.setData('application/timeline-node', JSON.stringify(payload));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex-1 overflow-y-auto p-3">
        <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          노드 팔레트
        </div>
        <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
          {canEdit
            ? '캔버스로 드래그해 추가하세요. 핸들을 끌어 연결합니다.'
            : '보기/댓글 권한으로 편집이 비활성화되어 있습니다.'}
        </p>

        <div className="space-y-1.5">
          <div
            draggable={canEdit}
            onDragStart={(e) => onDragStart(e, { kind: 'PLATFORM', label: '플랫폼' })}
            className={`flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 ${
              canEdit ? 'cursor-grab hover:border-slate-400 hover:bg-slate-100' : 'opacity-60'
            }`}
          >
            <Cloud className="h-4 w-4 text-slate-600" />
            공통 플랫폼 영역
          </div>
        </div>

        <div className="mb-2 mt-5 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            연구주제 ({topics.length})
          </span>
          {canEdit && (
            <button
              onClick={() => setActiveModal('topics')}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 hover:bg-blue-50"
            >
              <Settings2 className="h-3 w-3" />
              수정
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {topics.map((topic) => (
            <div
              key={topic.id}
              draggable={canEdit}
              onDragStart={(e) =>
                onDragStart(e, { kind: 'TOPIC', topicId: topic.id, label: topic.name })
              }
              title={topic.description || topic.name}
              className={`flex items-center gap-2 rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition-colors ${
                canEdit ? 'cursor-grab hover:bg-slate-50' : 'opacity-60'
              }`}
              style={{ borderColor: topic.color, borderLeftWidth: '3px' }}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" style={{ color: topic.color }} />
              <span className="truncate">{topic.name}</span>
            </div>
          ))}
        </div>

        <div className="mb-2 mt-5 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            데이터 유형
          </span>
          {isOwner && (
            <button
              onClick={() => setActiveModal('dataTypes')}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 hover:bg-blue-50"
            >
              <Settings2 className="h-3 w-3" />
              관리
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {dataTypes.map((dt) => (
            <div
              key={dt.key}
              draggable={canEdit}
              onDragStart={(e) =>
                onDragStart(e, { kind: 'DATASET', dataTypeKey: dt.key, label: dt.label })
              }
              title={dt.description}
              className={`flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 shadow-2xs transition-colors ${
                canEdit ? 'cursor-grab hover:border-slate-300 hover:bg-slate-50' : 'opacity-60'
              }`}
              style={{ borderLeftWidth: '3px', borderLeftColor: dt.color }}
            >
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white"
                style={{ backgroundColor: dt.color }}
              >
                <IconByKey icon={dt.icon} className="h-3 w-3" />
              </span>
              <span className="truncate">{dt.label}</span>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            범례
          </div>
          <ul className="space-y-1.5 text-[11px] text-slate-600">
            <li className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-5 bg-slate-500" />
              실선: 1회 / 정기 흐름
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-slate-500" />
              점선: 실시간 흐름
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-5 rounded bg-amber-400/70" />
              상·하류 강조 경로
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-5 rounded bg-slate-200 opacity-40" />
              흐림: 비활성 연차 / 필터 외
            </li>
          </ul>
        </div>
      </div>
    </aside>
  );
}
