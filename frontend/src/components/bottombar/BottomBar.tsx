import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Grid3X3, Wifi, WifiOff, X } from 'lucide-react';
import type { ValidationIssue } from '@timeline/shared';
import type { ConnectionStatus } from '../../collab/useYjsCanvas';
import { useEditorStore } from '../../store/useEditorStore';

interface BottomBarProps {
  connectionStatus: ConnectionStatus;
  nodeCount: number;
  edgeCount: number;
  validationIssues: ValidationIssue[];
}

export function BottomBar({
  connectionStatus,
  nodeCount,
  edgeCount,
  validationIssues,
}: BottomBarProps) {
  const [issuesOpen, setIssuesOpen] = useState(false);
  const snapToGrid = useEditorStore((s) => s.snapToGrid);
  const toggleSnap = useEditorStore((s) => s.toggleSnap);
  const selectNode = useEditorStore((s) => s.selectNode);
  const selectEdge = useEditorStore((s) => s.selectEdge);

  return (
    <footer className="relative z-30 flex h-9 shrink-0 items-center justify-between border-t border-slate-200 bg-white px-3 text-[11px] text-slate-600">
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSnap}
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${
            snapToGrid ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-100'
          }`}
        >
          <Grid3X3 className="h-3.5 w-3.5" />
          스냅: {snapToGrid ? 'ON' : 'OFF'}
        </button>

        <span className="text-slate-300">|</span>
        <span>
          노드 <strong>{nodeCount}</strong> · 흐름 <strong>{edgeCount}</strong>
        </span>

        <span className="text-slate-300">|</span>
        <button
          onClick={() => setIssuesOpen((v) => !v)}
          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
            validationIssues.length > 0
              ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {validationIssues.length > 0 ? (
            <>
              <AlertTriangle className="h-3.5 w-3.5" />
              검증 경고 {validationIssues.length}건
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              경고 없음
            </>
          )}
        </button>
      </div>

      <div className="flex items-center gap-2">
        {connectionStatus === 'connected' ? (
          <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
            <Wifi className="h-3.5 w-3.5" />
            실시간 연결됨
          </span>
        ) : connectionStatus === 'connecting' ? (
          <span className="inline-flex items-center gap-1 font-medium text-amber-600">
            <Wifi className="h-3.5 w-3.5 animate-pulse" />
            연결 중...
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-medium text-rose-600">
            <WifiOff className="h-3.5 w-3.5" />
            연결 끊김 (재연결 중)
          </span>
        )}
      </div>

      {issuesOpen && validationIssues.length > 0 && (
        <div className="absolute bottom-10 left-4 z-50 max-h-64 w-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">흐름도 검증 경고</span>
            <button onClick={() => setIssuesOpen(false)} className="text-slate-400 hover:text-slate-600">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="space-y-1.5">
            {validationIssues.map((issue) => (
              <li key={issue.id}>
                <button
                  onClick={() => {
                    if (issue.edgeId) selectEdge(issue.edgeId);
                    else if (issue.nodeId) selectNode(issue.nodeId);
                    setIssuesOpen(false);
                  }}
                  className="flex w-full items-start gap-2 rounded-lg border border-amber-100 bg-amber-50/70 p-2 text-left text-[11px] text-amber-900 hover:bg-amber-100"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{issue.message}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </footer>
  );
}
