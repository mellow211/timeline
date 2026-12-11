import { useState } from 'react';
import {
  ArrowLeft,
  Download,
  Filter,
  History,
  LayoutGrid,
  Redo2,
  Share2,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import type {
  AwarenessState,
  DataTypeConfig,
  Project,
  ProjectMember,
  ResearchTopic,
} from '@timeline/shared';
import { useEditorStore } from '../../store/useEditorStore';

interface TopBarProps {
  project: Project;
  topics: ResearchTopic[];
  dataTypes: DataTypeConfig[];
  members: ProjectMember[];
  peers: Array<AwarenessState & { clientId: number }>;
  canEdit: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onBack: () => void;
  onAutoLayout: () => void;
}

export function TopBar({
  project,
  topics,
  dataTypes,
  members,
  peers,
  canEdit,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onBack,
  onAutoLayout,
}: TopBarProps) {
  const [filterOpen, setFilterOpen] = useState(false);

  const selectedYear = useEditorStore((s) => s.selectedYear);
  const setSelectedYear = useEditorStore((s) => s.setSelectedYear);
  const filters = useEditorStore((s) => s.filters);
  const toggleFilter = useEditorStore((s) => s.toggleFilter);
  const clearFilters = useEditorStore((s) => s.clearFilters);
  const setActiveModal = useEditorStore((s) => s.setActiveModal);

  const activeFilterCount =
    filters.ownerIds.length + filters.topicIds.length + filters.dataTypeKeys.length;

  const uniquePeers = Array.from(
    new Map(peers.map((p) => [p.userId, p])).values(),
  );

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 shadow-xs">
      {/* Left: back + project title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          onClick={onBack}
          title="프로젝트 목록으로"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold text-slate-900">{project.name}</h1>
          <p className="text-[11px] text-slate-500">
            {project.periodStart}~{project.periodEnd} ({project.years}개년)
          </p>
        </div>
      </div>

      {/* Center: Year tabs */}
      <div className="flex items-center rounded-lg bg-slate-100 p-0.5">
        <button
          onClick={() => setSelectedYear(null)}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
            selectedYear === null
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          전체
        </button>
        {Array.from({ length: project.years }, (_, i) => i + 1).map((year) => (
          <button
            key={year}
            onClick={() => setSelectedYear(year)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              selectedYear === year
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {year}차
          </button>
        ))}
      </div>

      {/* Right: actions + online avatars */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Filter button & dropdown */}
        <div className="relative">
          <button
            onClick={() => setFilterOpen((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              activeFilterCount > 0
                ? 'border-blue-300 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            필터
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-blue-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {filterOpen && (
            <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">흐름 필터</span>
                <div className="flex items-center gap-2">
                  {activeFilterCount > 0 && (
                    <button
                      onClick={clearFilters}
                      className="text-[11px] font-medium text-blue-600 hover:underline"
                    >
                      초기화
                    </button>
                  )}
                  <button
                    onClick={() => setFilterOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-1 font-semibold text-slate-600">데이터 유형</div>
                  <div className="flex flex-wrap gap-1.5">
                    {dataTypes.map((dt) => {
                      const active = filters.dataTypeKeys.includes(dt.key);
                      return (
                        <button
                          key={dt.key}
                          onClick={() => toggleFilter('dataTypeKeys', dt.key)}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {dt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1 font-semibold text-slate-600">연구주제</div>
                  <div className="flex flex-wrap gap-1.5">
                    {topics.map((t) => {
                      const active = filters.topicIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          onClick={() => toggleFilter('topicIds', t.id)}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {t.name.split(':')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1 font-semibold text-slate-600">담당자</div>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => {
                      const active = filters.ownerIds.includes(m.userId);
                      return (
                        <button
                          key={m.userId}
                          onClick={() => toggleFilter('ownerIds', m.userId)}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {m.user.name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {canEdit && (
          <>
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="되돌리기 (Cmd/Ctrl+Z)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35 disabled:hover:bg-white"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="다시 실행 (Cmd/Ctrl+Shift+Z)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35 disabled:hover:bg-white"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onAutoLayout}
              title="스윔레인 자동 정렬"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              자동정렬
            </button>
            <button
              onClick={() => setActiveModal('ai')}
              title="Gemini AI로 자연어 수정 요청"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI 수정
            </button>
          </>
        )}

        <button
          onClick={() => setActiveModal('snapshot')}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <History className="h-3.5 w-3.5" />
          버전
        </button>

        <button
          onClick={() => setActiveModal('share')}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Share2 className="h-3.5 w-3.5" />
          공유
        </button>

        <button
          onClick={() => setActiveModal('export')}
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          내보내기
        </button>

        <div className="ml-1 flex items-center -space-x-1.5 border-l border-slate-200 pl-2">
          {uniquePeers.slice(0, 5).map((peer) => (
            <span
              key={peer.userId}
              title={`${peer.name} (접속 중)`}
              className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold text-white shadow-xs"
              style={{ backgroundColor: peer.color }}
            >
              {peer.name.slice(0, 1)}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}
