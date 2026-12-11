import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { ReactFlowProvider } from '@xyflow/react';
import {
  validateFlowGraph,
  type CommentItem,
  type DataTypeConfig,
  type Project,
  type ProjectMember,
  type ResearchTopic,
} from '@timeline/shared';
import { apiFetch } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useEditorStore } from '../store/useEditorStore';
import { useYjsCanvas } from '../collab/useYjsCanvas';
import { computeAutoLayout } from '../layout/elkLayout';
import { TopBar } from '../components/topbar/TopBar';
import { LeftPalette } from '../components/sidebar-left/LeftPalette';
import { FlowCanvas } from '../components/canvas/FlowCanvas';
import { RightPanel } from '../components/sidebar-right/RightPanel';
import { BottomBar } from '../components/bottombar/BottomBar';
import { SnapshotModal } from '../components/modals/SnapshotModal';
import { ShareModal } from '../components/modals/ShareModal';
import { ExportModal } from '../components/modals/ExportModal';
import { DataTypeModal } from '../components/modals/DataTypeModal';
import { TopicModal } from '../components/modals/TopicModal';
import { AiEditModal, type AiAction } from '../components/modals/AiEditModal';

interface EditorPageProps {
  projectId: string;
  onBack: () => void;
}

export function EditorPage({ projectId, onBack }: EditorPageProps) {
  const user = useAuthStore((s) => s.user);
  const activeModal = useEditorStore((s) => s.activeModal);
  const setActiveModal = useEditorStore((s) => s.setActiveModal);
  const resetEditor = useEditorStore((s) => s.reset);

  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [metaTopics, setMetaTopics] = useState<ResearchTopic[]>([]);
  const [metaDataTypes, setMetaDataTypes] = useState<DataTypeConfig[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadError, setLoadError] = useState('');
  const [undoToast, setUndoToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const yjs = useYjsCanvas(projectId, user);

  const showUndoToast = useCallback((message: string) => {
    setUndoToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setUndoToast(null), 5000);
  }, []);

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      const target = yjs.nodes.find((n) => n.id === nodeId);
      yjs.deleteNode(nodeId);
      showUndoToast(`"${target?.name ?? '노드'}"이(가) 삭제되었습니다.`);
    },
    [yjs, showUndoToast],
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      const target = yjs.edges.find((e) => e.id === edgeId);
      yjs.deleteEdge(edgeId);
      showUndoToast(`흐름("${target?.label || '연결'}")이 삭제되었습니다.`);
    },
    [yjs, showUndoToast],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          yjs.redo();
        } else {
          yjs.undo();
          setUndoToast(null);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        yjs.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [yjs]);

  useEffect(() => {
    resetEditor();
    let cancelled = false;
    Promise.all([
      apiFetch<{
        project: Project;
        members: ProjectMember[];
        topics: ResearchTopic[];
        dataTypes: DataTypeConfig[];
      }>(`/api/projects/${projectId}`),
      apiFetch<{ comments: CommentItem[] }>(`/api/projects/${projectId}/comments`),
    ])
      .then(([projRes, cmtRes]) => {
        if (cancelled) return;
        setProject(projRes.project);
        setMembers(projRes.members);
        setMetaTopics(projRes.topics);
        setMetaDataTypes(projRes.dataTypes);
        setComments(cmtRes.comments);
      })
      .catch((err) => {
        if (!cancelled) setLoadError((err as Error).message);
      });

    return () => {
      cancelled = true;
    };
  }, [projectId, resetEditor]);

  const topics = yjs.topics.length > 0 ? yjs.topics : metaTopics;
  const dataTypes = yjs.dataTypes.length > 0 ? yjs.dataTypes : metaDataTypes;

  const myRole = project?.myRole ?? 'VIEWER';
  const isOwner = myRole === 'OWNER';
  const canEdit = myRole === 'OWNER' || myRole === 'EDITOR';
  const canComment = myRole === 'OWNER' || myRole === 'EDITOR' || myRole === 'COMMENTER';

  const validationIssues = useMemo(
    () => validateFlowGraph(yjs.nodes, yjs.edges),
    [yjs.nodes, yjs.edges],
  );

  const commentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of comments) {
      if (c.parentId || c.resolved) continue;
      const key = `${c.targetType}:${c.targetId}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [comments]);

  const handleAutoLayout = useCallback(async () => {
    const updates = await computeAutoLayout(yjs.nodes, yjs.edges, topics, project?.years ?? 5);
    if (updates.length > 0) {
      yjs.batchUpdateNodePositions(updates);
    }
  }, [yjs, topics, project?.years]);

  const handleApplyAiActions = useCallback(
    async (actions: AiAction[]) => {
      const tempIdMap = new Map<string, string>();
      const nextNodes = yjs.nodes.map((n) => ({ ...n }));
      const nextNodeMap = new Map(nextNodes.map((n) => [n.id, n]));

      for (const action of actions) {
        if (action.type === 'add_node') {
          const realId = `${(action.node.kind || 'DATASET').toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
          if (action.node.id) tempIdMap.set(action.node.id, realId);
          const created = {
            id: realId,
            projectId,
            kind: action.node.kind || 'DATASET',
            dataTypeKey:
              (action.node.kind || 'DATASET') === 'DATASET'
                ? action.node.dataTypeKey || 'derived'
                : null,
            name: action.node.name,
            topicId: action.node.topicId ?? topics[0]?.id ?? null,
            ownerIds: action.node.ownerIds ?? [],
            yearStart: Math.max(1, Math.min(project?.years ?? 5, Number(action.node.yearStart ?? 1))),
            yearEnd: Math.max(
              Number(action.node.yearStart ?? 1),
              Math.min(project?.years ?? 5, Number(action.node.yearEnd ?? action.node.yearStart ?? 5)),
            ),
            status: action.node.status ?? 'PLAN',
            securityLevel: action.node.securityLevel ?? 'INTERNAL',
            description: action.node.description ?? '',
            dataScale: action.node.dataScale ?? '',
            dataFormat: action.node.dataFormat ?? '',
            tags: action.node.tags ?? [],
            attrs: {},
            posX: 600,
            posY: 200,
          };
          yjs.upsertNode(created);
          nextNodes.push(created);
          nextNodeMap.set(realId, created);
        } else if (action.type === 'update_node') {
          yjs.updateNodeFields(action.id, action.patch);
          const target = nextNodeMap.get(action.id);
          if (target) Object.assign(target, action.patch);
        } else if (action.type === 'delete_node') {
          yjs.deleteNode(action.id);
          nextNodeMap.delete(action.id);
        } else if (action.type === 'add_edge') {
          const sourceId = tempIdMap.get(action.edge.sourceId) ?? action.edge.sourceId;
          const targetId = tempIdMap.get(action.edge.targetId) ?? action.edge.targetId;
          yjs.upsertEdge({
            id: `edge-${crypto.randomUUID().slice(0, 8)}`,
            projectId,
            sourceId,
            targetId,
            sourceHandle: action.edge.sourceHandle ?? null,
            targetHandle: action.edge.targetHandle ?? null,
            label: action.edge.label ?? '흐름',
            frequency: action.edge.frequency ?? 'PERIODIC',
            yearStart: Number(action.edge.yearStart ?? 1),
            note: action.edge.note ?? '',
          });
        } else if (action.type === 'update_edge') {
          yjs.updateEdgeFields(action.id, action.patch);
        } else if (action.type === 'delete_edge') {
          yjs.deleteEdge(action.id);
        }
      }

      const updates = await computeAutoLayout(
        Array.from(nextNodeMap.values()),
        yjs.edges,
        topics,
        project?.years ?? 5,
      );
      if (updates.length > 0) {
        yjs.batchUpdateNodePositions(updates);
      }
      showUndoToast(`AI 수정 ${actions.length}건이 적용되었습니다.`);
    },
    [yjs, projectId, topics, project?.years, showUndoToast],
  );

  const handleAddComment = useCallback(
    async (payload: {
      targetType: 'NODE' | 'EDGE';
      targetId: string;
      parentId?: string | null;
      body: string;
      mentions: string[];
    }) => {
      const data = await apiFetch<{ comment: CommentItem }>(
        `/api/projects/${projectId}/comments`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      if (data.comment) {
        setComments((prev) => [...prev, data.comment]);
      }
    },
    [projectId],
  );

  const handleToggleResolve = useCallback(
    async (commentId: string, resolved: boolean) => {
      const data = await apiFetch<{ comment: CommentItem }>(
        `/api/projects/${projectId}/comments/${commentId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ resolved }),
        },
      );
      if (data.comment) {
        setComments((prev) => prev.map((c) => (c.id === commentId ? data.comment : c)));
      }
    },
    [projectId],
  );

  const handleDeleteComment = useCallback(
    async (commentId: string) => {
      await apiFetch(`/api/projects/${projectId}/comments/${commentId}`, {
        method: 'DELETE',
      });
      setComments((prev) => prev.filter((c) => c.id !== commentId && c.parentId !== commentId));
    },
    [projectId],
  );

  if (loadError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <p className="text-sm font-bold text-rose-600">{loadError}</p>
        <button
          onClick={onBack}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          목록으로 돌아가기
        </button>
      </div>
    );
  }

  if (!project || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        프로젝트를 불러오는 중...
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      <TopBar
        project={project}
        topics={topics}
        dataTypes={dataTypes}
        members={members}
        peers={yjs.peers}
        canEdit={canEdit}
        canUndo={yjs.canUndo}
        canRedo={yjs.canRedo}
        onUndo={() => {
          yjs.undo();
          setUndoToast(null);
        }}
        onRedo={yjs.redo}
        onBack={onBack}
        onAutoLayout={handleAutoLayout}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftPalette topics={topics} dataTypes={dataTypes} canEdit={canEdit} isOwner={isOwner} />

        <ReactFlowProvider>
          <FlowCanvas
            projectId={projectId}
            years={project.years}
            periodStart={project.periodStart}
            nodes={yjs.nodes}
            edges={yjs.edges}
            topics={topics}
            dataTypes={dataTypes}
            members={members}
            commentCounts={commentCounts}
            validationIssues={validationIssues}
            peers={yjs.peers}
            localClientId={yjs.localClientId}
            canEdit={canEdit}
            onUpsertNode={yjs.upsertNode}
            onUpdateNodeFields={yjs.updateNodeFields}
            onBatchMove={yjs.batchUpdateNodePositions}
            onDeleteNode={handleDeleteNode}
            onUpsertEdge={yjs.upsertEdge}
            onDeleteEdge={handleDeleteEdge}
            onCursorMove={yjs.setCursor}
            onSelectionChange={yjs.setSelectionAwareness}
          />
        </ReactFlowProvider>

        <RightPanel
          years={project.years}
          nodes={yjs.nodes}
          edges={yjs.edges}
          topics={topics}
          dataTypes={dataTypes}
          members={members}
          comments={comments}
          currentUserId={user.id}
          canEdit={canEdit}
          canComment={canComment}
          onUpdateNode={yjs.updateNodeFields}
          onDeleteNode={handleDeleteNode}
          onUpdateEdge={yjs.updateEdgeFields}
          onDeleteEdge={handleDeleteEdge}
          onAddComment={handleAddComment}
          onToggleResolve={handleToggleResolve}
          onDeleteComment={handleDeleteComment}
        />
      </div>

      <BottomBar
        connectionStatus={yjs.status}
        nodeCount={yjs.nodes.length}
        edgeCount={yjs.edges.length}
        validationIssues={validationIssues}
      />

      {activeModal === 'snapshot' && (
        <SnapshotModal
          projectId={projectId}
          canEdit={canEdit}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'share' && (
        <ShareModal
          projectId={projectId}
          members={members}
          isOwner={isOwner}
          onMembersChange={setMembers}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'export' && (
        <ExportModal
          projectId={projectId}
          projectName={project.name}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'dataTypes' && (
        <DataTypeModal
          projectId={projectId}
          dataTypes={dataTypes}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'topics' && (
        <TopicModal
          projectId={projectId}
          topics={topics}
          canEdit={canEdit}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'ai' && (
        <AiEditModal
          projectId={projectId}
          nodes={yjs.nodes}
          edges={yjs.edges}
          onApply={handleApplyAiActions}
          onClose={() => setActiveModal(null)}
        />
      )}

      {undoToast && (
        <div className="fixed bottom-12 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-xs text-white shadow-2xl">
          <span>{undoToast}</span>
          <button
            onClick={() => {
              yjs.undo();
              setUndoToast(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 font-semibold text-white hover:bg-blue-500"
          >
            <Undo2 className="h-3.5 w-3.5" />
            되돌리기
          </button>
        </div>
      )}
    </div>
  );
}
