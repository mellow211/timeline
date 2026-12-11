import { MessageSquare, SlidersHorizontal } from 'lucide-react';
import type {
  CommentItem,
  DataTypeConfig,
  FlowEdgeData,
  FlowNodeData,
  ProjectMember,
  ResearchTopic,
} from '@timeline/shared';
import { useEditorStore } from '../../store/useEditorStore';
import { PropertyPanel } from './PropertyPanel';
import { CommentPanel } from './CommentPanel';

interface RightPanelProps {
  years: number;
  nodes: FlowNodeData[];
  edges: FlowEdgeData[];
  topics: ResearchTopic[];
  dataTypes: DataTypeConfig[];
  members: ProjectMember[];
  comments: CommentItem[];
  currentUserId: string;
  canEdit: boolean;
  canComment: boolean;
  onUpdateNode: (id: string, patch: Partial<FlowNodeData>) => void;
  onDeleteNode: (id: string) => void;
  onUpdateEdge: (id: string, patch: Partial<FlowEdgeData>) => void;
  onDeleteEdge: (id: string) => void;
  onAddComment: (payload: {
    targetType: 'NODE' | 'EDGE';
    targetId: string;
    parentId?: string | null;
    body: string;
    mentions: string[];
  }) => Promise<void>;
  onToggleResolve: (commentId: string, resolved: boolean) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}

export function RightPanel(props: RightPanelProps) {
  const rightTab = useEditorStore((s) => s.rightTab);
  const setRightTab = useEditorStore((s) => s.setRightTab);
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
  const selectedEdgeId = useEditorStore((s) => s.selectedEdgeId);

  const selectedNode = selectedNodeId
    ? props.nodes.find((n) => n.id === selectedNodeId) ?? null
    : null;
  const selectedEdge = selectedEdgeId
    ? props.edges.find((e) => e.id === selectedEdgeId) ?? null
    : null;

  const targetType = selectedNode ? 'NODE' : selectedEdge ? 'EDGE' : null;
  const targetId = selectedNode?.id ?? selectedEdge?.id ?? null;
  const targetLabel = selectedNode?.name ?? selectedEdge?.label ?? null;

  const openCommentCount = targetType && targetId
    ? props.comments.filter(
        (c) => c.targetType === targetType && c.targetId === targetId && !c.parentId && !c.resolved,
      ).length
    : 0;

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-slate-200 bg-white">
      <div className="flex h-10 shrink-0 border-b border-slate-200">
        <button
          onClick={() => setRightTab('properties')}
          className={`flex flex-1 items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
            rightTab === 'properties'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          속성
        </button>
        <button
          onClick={() => setRightTab('comments')}
          className={`flex flex-1 items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
            rightTab === 'comments'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          댓글
          {openCommentCount > 0 && (
            <span className="rounded-full bg-blue-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
              {openCommentCount}
            </span>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {rightTab === 'properties' ? (
          <PropertyPanel
            years={props.years}
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            nodes={props.nodes}
            topics={props.topics}
            dataTypes={props.dataTypes}
            members={props.members}
            canEdit={props.canEdit}
            onUpdateNode={props.onUpdateNode}
            onDeleteNode={props.onDeleteNode}
            onUpdateEdge={props.onUpdateEdge}
            onDeleteEdge={props.onDeleteEdge}
          />
        ) : (
          <CommentPanel
            targetType={targetType}
            targetId={targetId}
            targetLabel={targetLabel}
            comments={props.comments}
            members={props.members}
            currentUserId={props.currentUserId}
            canComment={props.canComment}
            onAddComment={props.onAddComment}
            onToggleResolve={props.onToggleResolve}
            onDeleteComment={props.onDeleteComment}
          />
        )}
      </div>
    </aside>
  );
}
