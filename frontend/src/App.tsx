import { useEffect, useState } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { ProjectsPage } from './pages/ProjectsPage';
import { EditorPage } from './pages/EditorPage';

const DEFAULT_PROJECT_ID = 'proj-demo-5yr';

export function App() {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const init = useAuthStore((s) => s.init);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    if (window.location.hash === '#/' || window.location.hash === '#/projects') {
      return null;
    }
    const match = window.location.hash.match(/^#\/project\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : DEFAULT_PROJECT_ID;
  });

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#/' || window.location.hash === '#/projects') {
        setActiveProjectId(null);
        return;
      }
      const match = window.location.hash.match(/^#\/project\/(.+)$/);
      setActiveProjectId(match ? decodeURIComponent(match[1]) : DEFAULT_PROJECT_ID);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openProject = (projectId: string) => {
    window.location.hash = `/project/${encodeURIComponent(projectId)}`;
    setActiveProjectId(projectId);
  };

  const backToList = () => {
    window.location.hash = '/';
    setActiveProjectId(null);
  };

  if (!initialized) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        초기화 중...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center text-sm text-slate-600">
        <p className="font-semibold text-slate-800">서버에 연결하는 중이거나 잠시 대기 중입니다.</p>
        <p className="text-xs text-slate-500">
          무료 서버 첫 접속 시 20~40초 정도 걸릴 수 있습니다.
        </p>
        <button
          onClick={() => void init()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          다시 연결
        </button>
      </div>
    );
  }

  if (activeProjectId) {
    return <EditorPage projectId={activeProjectId} onBack={backToList} />;
  }

  return <ProjectsPage onOpenProject={openProject} />;
}

export default App;
