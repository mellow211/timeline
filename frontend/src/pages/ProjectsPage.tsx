import { useEffect, useState } from 'react';
import { FolderKanban, LogOut, Network, Plus, Users } from 'lucide-react';
import { ROLE_META, type Project } from '@timeline/shared';
import { apiFetch } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';

interface ProjectListItem extends Project {
  nodeCount: number;
  edgeCount: number;
  memberCount: number;
}

interface ProjectsPageProps {
  onOpenProject: (projectId: string) => void;
}

export function ProjectsPage({ onOpenProject }: ProjectsPageProps) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [periodStart, setPeriodStart] = useState(2026);
  const [years, setYears] = useState(5);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ projects: ProjectListItem[] }>('/api/projects');
      setProjects(data.projects);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const data = await apiFetch<{ project: Project }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), description: description.trim(), periodStart, years }),
    });
    setName('');
    setDescription('');
    setCreating(false);
    await load();
    onOpenProject(data.project.id);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Network className="h-4.5 w-4.5" />
            </div>
            <span className="text-sm font-bold text-slate-900">연구 데이터 흐름도 워크스페이스</span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {user && (
              <div className="flex items-center gap-2">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {user.name.slice(0, 1)}
                </span>
                <span className="font-semibold text-slate-700">{user.name}</span>
              </div>
            )}
            <button
              onClick={logout}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              로그아웃
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">내 연구과제 프로젝트</h1>
            <p className="mt-1 text-xs text-slate-500">
              프로젝트를 선택해 실시간 흐름도 공동 편집을 시작하세요.
            </p>
          </div>
          <button
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            새 프로젝트
          </button>
        </div>

        {creating && (
          <form
            onSubmit={handleCreate}
            className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-slate-700">과제명</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 2026~2030 차세대 연구 데이터 플랫폼 기획"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-slate-700">설명</span>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="과제 목표 및 공통 플랫폼 개요"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">시작 연도</span>
                <input
                  type="number"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">총 기간(년)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                생성 및 열기
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="py-12 text-center text-sm text-slate-400">프로젝트를 불러오는 중...</p>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <FolderKanban className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">참여 중인 프로젝트가 없습니다</p>
            <p className="mt-1 text-xs text-slate-500">새 프로젝트를 생성하거나 과제책임자에게 초대를 요청하세요.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {projects.map((p) => (
              <button
                key={p.id}
                onClick={() => onOpenProject(p.id)}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition-all hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 group-hover:text-blue-700">
                    {p.name}
                  </h2>
                  {p.myRole && (
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {ROLE_META[p.myRole].label}
                    </span>
                  )}
                </div>
                {p.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {p.description}
                  </p>
                )}
                <div className="mt-4 flex w-full items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <span>
                    {p.periodStart}~{p.periodEnd} ({p.years}개년)
                  </span>
                  <span>노드 {p.nodeCount}</span>
                  <span>흐름 {p.edgeCount}</span>
                  <span className="ml-auto inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {p.memberCount}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
