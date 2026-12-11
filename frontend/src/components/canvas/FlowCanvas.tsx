import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  applyNodeChanges,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeTypes,
  type Node,
  type NodeChange,
  type NodeTypes,
} from '@xyflow/react';
import {
  getUpstreamDownstream,
  isEdgeActiveInYear,
  isNodeActiveInYear,
  type AwarenessState,
  type DataTypeConfig,
  type FlowEdgeData,
  type FlowNodeData,
  type ProjectMember,
  type ResearchTopic,
  type ValidationIssue,
} from '@timeline/shared';
import { useEditorStore } from '../../store/useEditorStore';
import { PlatformNode } from './nodes/PlatformNode';
import { TopicNode } from './nodes/TopicNode';
import { DatasetNode } from './nodes/DatasetNode';
import {
  computeLaneMetrics,
  DIAG_PANEL_W,
  SWIMLANE_COL_W,
  SWIMLANE_GRID_X,
  SWIMLANE_HEADER_W,
  SWIMLANE_YEAR_H,
  SwimlaneGridNode,
} from './nodes/SwimlaneGridNode';
import { computeAutoLayout } from '../../layout/elkLayout';
import { FlowEdge } from './edges/FlowEdge';
import { CursorOverlay } from './CursorOverlay';

const nodeTypes: NodeTypes = {
  platform: PlatformNode,
  topic: TopicNode,
  dataset: DatasetNode,
  swimlaneGrid: SwimlaneGridNode,
};

const edgeTypes: EdgeTypes = {
  flow: FlowEdge,
};

interface FlowCanvasProps {
  projectId: string;
  years: number;
  periodStart: number;
  nodes: FlowNodeData[];
  edges: FlowEdgeData[];
  topics: ResearchTopic[];
  dataTypes: DataTypeConfig[];
  members: ProjectMember[];
  commentCounts: Map<string, number>;
  validationIssues: ValidationIssue[];
  peers: Array<AwarenessState & { clientId: number }>;
  localClientId: number;
  canEdit: boolean;
  onUpsertNode: (node: FlowNodeData) => void;
  onUpdateNodeFields: (id: string, patch: Partial<FlowNodeData>) => void;
  onBatchMove: (updates: Array<{ id: string; posX: number; posY: number; width?: number; height?: number }>) => void;
  onDeleteNode: (id: string) => void;
  onUpsertEdge: (edge: FlowEdgeData) => void;
  onDeleteEdge: (id: string) => void;
  onCursorMove: (cursor: { x: number; y: number } | null) => void;
  onSelectionChange: (nodeIds: string[], edgeIds: string[]) => void;
}

export function FlowCanvas({
  projectId,
  years,
  periodStart,
  nodes,
  edges,
  topics,
  dataTypes,
  members,
  commentCounts,
  validationIssues,
  peers,
  localClientId,
  canEdit,
  onUpsertNode,
  onUpdateNodeFields,
  onBatchMove,
  onDeleteNode,
  onUpsertEdge,
  onDeleteEdge,
  onCursorMove,
  onSelectionChange,
}: FlowCanvasProps) {
  const { screenToFlowPosition } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const draggingIdsRef = useRef<Set<string>>(new Set());

  const [rfNodes, setRfNodes] = useNodesState<Node>([]);

  const selectedYear = useEditorStore((s) => s.selectedYear);
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
  const selectedEdgeId = useEditorStore((s) => s.selectedEdgeId);
  const snapToGrid = useEditorStore((s) => s.snapToGrid);
  const filters = useEditorStore((s) => s.filters);
  const selectNode = useEditorStore((s) => s.selectNode);
  const selectEdge = useEditorStore((s) => s.selectEdge);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.userId, m.user])),
    [members],
  );
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const dataTypeMap = useMemo(() => new Map(dataTypes.map((d) => [d.key, d])), [dataTypes]);
  const rawNodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const warningNodeIds = useMemo(
    () => new Set(validationIssues.map((i) => i.nodeId).filter(Boolean) as string[]),
    [validationIssues],
  );

  const hasActiveFilters =
    filters.ownerIds.length > 0 ||
    filters.topicIds.length > 0 ||
    filters.dataTypeKeys.length > 0;

  const flowHighlight = useMemo(() => {
    if (!selectedNodeId) return null;
    const selected = rawNodeMap.get(selectedNodeId);
    if (!selected || selected.kind === 'PLATFORM') return null;
    return getUpstreamDownstream(selectedNodeId, edges);
  }, [selectedNodeId, rawNodeMap, edges]);

  const laneMetrics = useMemo(
    () => computeLaneMetrics(topics, nodes, years),
    [topics, nodes, years],
  );

  // Sync Yjs nodes into React Flow's internal node state without clobbering active drags or measured dimensions
  useEffect(() => {
    setRfNodes((prevNodes) => {
      const prevMap = new Map(prevNodes.map((n) => [n.id, n]));
      const sorted = [...nodes]
        .filter((n) => n.kind !== 'PLATFORM')
        .sort((a, b) => a.id.localeCompare(b.id));

      const swimlaneNode: Node = {
        id: '__swimlane_grid__',
        type: 'swimlaneGrid',
        position: { x: 0, y: 0 },
        draggable: false,
        selectable: false,
        connectable: false,
        focusable: false,
        zIndex: -1000,
        data: {
          topics,
          years,
          periodStart,
          selectedYear,
          rowHeights: laneMetrics.rowHeights,
          rowTops: laneMetrics.rowTops,
          totalGridH: laneMetrics.totalGridH,
        },
      };

      const flowRfNodes: Node[] = sorted.map((raw) => {
        const prev = prevMap.get(raw.id);
        const isDragging = draggingIdsRef.current.has(raw.id);
        const position =
          isDragging && prev
            ? prev.position
            : {
                x: Number.isFinite(raw.posX) ? raw.posX : 100,
                y: Number.isFinite(raw.posY) ? raw.posY : 100,
              };

        const owners = (raw.ownerIds ?? [])
          .map((id) => memberMap.get(id))
          .filter((u): u is NonNullable<typeof u> => Boolean(u));

        const remoteSelectors = peers
          .filter((p) => p.clientId !== localClientId && p.selectedNodeIds?.includes(raw.id))
          .map((p) => ({ name: p.name, color: p.color }));

        if (raw.kind === 'PLATFORM') {
          return {
            ...(prev ?? {}),
            id: raw.id,
            type: 'platform',
            position,
            selected: selectedNodeId === raw.id,
            draggable: canEdit,
            dragHandle: '.platform-drag-handle',
            selectable: true,
            zIndex: -1000,
            style: {
              width: raw.width ?? 1200,
              height: raw.height ?? 640,
            },
            data: {
              raw,
              canEdit,
              onResizeEnd: (width: number, height: number) =>
                onUpdateNodeFields(raw.id, {
                  width: Math.round(width),
                  height: Math.round(height),
                }),
            },
          } as Node;
        }

        const activeYear = isNodeActiveInYear(raw, selectedYear);
        let matchesFilter = true;
        if (hasActiveFilters) {
          if (filters.ownerIds.length > 0) {
            matchesFilter =
              matchesFilter && (raw.ownerIds ?? []).some((id) => filters.ownerIds.includes(id));
          }
          if (filters.topicIds.length > 0) {
            matchesFilter =
              matchesFilter && Boolean(raw.topicId && filters.topicIds.includes(raw.topicId));
          }
          if (filters.dataTypeKeys.length > 0) {
            matchesFilter =
              matchesFilter &&
              raw.kind === 'DATASET' &&
              Boolean(raw.dataTypeKey && filters.dataTypeKeys.includes(raw.dataTypeKey));
          }
        }

        const inFlow = flowHighlight ? flowHighlight.nodeIds.has(raw.id) : true;
        const dimmed = !activeYear || !matchesFilter || !inFlow;
        const highlighted = Boolean(
          flowHighlight && flowHighlight.nodeIds.has(raw.id) && raw.id !== selectedNodeId,
        );
        const commentCount = commentCounts.get(`NODE:${raw.id}`) ?? 0;

        if (raw.kind === 'TOPIC') {
          const topic = raw.topicId ? topicMap.get(raw.topicId) : null;
          return {
            ...(prev ?? {}),
            id: raw.id,
            type: 'topic',
            position,
            selected: selectedNodeId === raw.id,
            draggable: canEdit,
            zIndex: selectedNodeId === raw.id ? 20 : 10,
            data: {
              raw,
              topicColor: topic?.color || '#2563eb',
              owners,
              dimmed,
              highlighted,
              commentCount,
              remoteSelectors,
            },
          } as Node;
        }

        const dataType = raw.dataTypeKey ? dataTypeMap.get(raw.dataTypeKey) ?? null : null;
        const topicName = raw.topicId ? topicMap.get(raw.topicId)?.name ?? null : null;
        return {
          ...(prev ?? {}),
          id: raw.id,
          type: 'dataset',
          position,
          selected: selectedNodeId === raw.id,
          draggable: canEdit,
          zIndex: selectedNodeId === raw.id ? 20 : 10,
          data: {
            raw,
            dataType,
            topicName,
            owners,
            dimmed,
            highlighted,
            commentCount,
            hasWarning: warningNodeIds.has(raw.id),
            remoteSelectors,
          },
        } as Node;
      });

      return [swimlaneNode, ...flowRfNodes];
    });
  }, [
    nodes,
    topics,
    years,
    periodStart,
    laneMetrics,
    memberMap,
    peers,
    localClientId,
    selectedNodeId,
    canEdit,
    selectedYear,
    hasActiveFilters,
    filters,
    flowHighlight,
    commentCounts,
    topicMap,
    dataTypeMap,
    warningNodeIds,
    onUpdateNodeFields,
    setRfNodes,
  ]);

  const rfEdges: Edge[] = useMemo(() => {
    return edges
      .filter((e) => rawNodeMap.has(e.sourceId) && rawNodeMap.has(e.targetId))
      .map((raw) => {
        const activeYear = isEdgeActiveInYear(raw, rawNodeMap, selectedYear);
        const inFlow = flowHighlight ? flowHighlight.edgeIds.has(raw.id) : true;
        const dimmed = !activeYear || !inFlow;
        const highlighted = Boolean(flowHighlight && flowHighlight.edgeIds.has(raw.id));
        const selected = selectedEdgeId === raw.id;

        const sourceNode = rawNodeMap.get(raw.sourceId);
        const targetNode = rawNodeMap.get(raw.targetId);

        let sourceHandle = raw.sourceHandle ?? undefined;
        let targetHandle = raw.targetHandle ?? undefined;
        if (!sourceHandle || !targetHandle) {
          if (sourceNode && targetNode) {
            const dx = targetNode.posX - sourceNode.posX;
            const dy = targetNode.posY - sourceNode.posY;
            if (Math.abs(dy) > Math.abs(dx) * 1.1) {
              sourceHandle = sourceHandle ?? (dy >= 0 ? 'bottom' : 'top');
              targetHandle = targetHandle ?? (dy >= 0 ? 'top' : 'bottom');
            } else {
              sourceHandle = sourceHandle ?? (dx >= 0 ? 'right' : 'left');
              targetHandle = targetHandle ?? (dx >= 0 ? 'left' : 'right');
            }
          }
        }

        return {
          id: raw.id,
          type: 'flow',
          source: raw.sourceId,
          target: raw.targetId,
          sourceHandle,
          targetHandle,
          selected,
          reconnectable: canEdit,
          zIndex: selected || highlighted ? 15 : 5,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 18,
            height: 18,
            color: selected ? '#2563eb' : highlighted ? '#f59e0b' : '#64748b',
          },
          data: { raw, dimmed, highlighted },
        };
      });
  }, [edges, rawNodeMap, selectedYear, flowHighlight, selectedEdgeId]);

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      // Let React Flow cleanly apply dimensions, selections, and live drag positions locally
      setRfNodes((nds) => applyNodeChanges(changes, nds));

      if (!canEdit) return;
      for (const ch of changes) {
        if (ch.type === 'position') {
          if (ch.dragging) {
            draggingIdsRef.current.add(ch.id);
          } else if (ch.dragging === false) {
            draggingIdsRef.current.delete(ch.id);
          }
        } else if (ch.type === 'remove') {
          draggingIdsRef.current.delete(ch.id);
          onDeleteNode(ch.id);
        }
      }
    },
    [canEdit, setRfNodes, onDeleteNode],
  );

  const handleNodeDragStart = useCallback((_e: unknown, node: Node) => {
    draggingIdsRef.current.add(node.id);
  }, []);

  const handleNodeDragStop = useCallback(
    (_e: unknown, _node: Node, draggedNodes: Node[]) => {
      if (!canEdit) return;
      const nextRawNodes = nodes.map((n) => ({ ...n }));
      const rawById = new Map(nextRawNodes.map((n) => [n.id, n]));
      let touchedLaneNode = false;
      const directMoves: Array<{ id: string; posX: number; posY: number }> = [];

      for (const n of draggedNodes) {
        draggingIdsRef.current.delete(n.id);
        if (!Number.isFinite(n.position.x) || !Number.isFinite(n.position.y)) continue;

        const raw = rawById.get(n.id);
        if (!raw) continue;

        const isDiagNode = raw.tags?.includes('연계영역') || raw.tags?.includes('시작점');
        if (isDiagNode || n.position.x + 110 < DIAG_PANEL_W) {
          directMoves.push({
            id: n.id,
            posX: Math.round(n.position.x),
            posY: Math.round(n.position.y),
          });
          continue;
        }

        touchedLaneNode = true;
        const centerX = n.position.x + 110;
        const centerY = n.position.y + 52;

        // Detect which topic lane the node was dropped into
        let targetLaneIdx = topics.findIndex((t) => t.id === raw.topicId);
        for (let i = 0; i < topics.length; i++) {
          const top = laneMetrics.rowTops[i] ?? SWIMLANE_YEAR_H;
          const bottom = top + (laneMetrics.rowHeights[i] ?? 260);
          if (centerY >= top && centerY <= bottom) {
            targetLaneIdx = i;
            break;
          }
        }
        if (targetLaneIdx < 0 && topics.length > 0) targetLaneIdx = 0;
        const targetTopicId = topics[targetLaneIdx]?.id ?? raw.topicId;

        // Detect which column (0 = 기구축 데이터, 1..years = 1~5차년도)
        const relX = centerX - (SWIMLANE_GRID_X + SWIMLANE_HEADER_W);
        const colIdx = Math.max(0, Math.min(years, Math.floor(relX / SWIMLANE_COL_W)));

        const nextTags = new Set(raw.tags ?? []);
        let nextYearStart = raw.yearStart;
        let nextYearEnd = raw.yearEnd;

        if (colIdx === 0) {
          nextTags.add('기구축열');
        } else {
          nextTags.delete('기구축열');
          const duration = Math.max(0, (raw.yearEnd ?? raw.yearStart) - raw.yearStart);
          nextYearStart = colIdx;
          nextYearEnd = Math.min(years, colIdx + duration);
        }

        const updatedPatch: Partial<FlowNodeData> = {
          topicId: targetTopicId,
          yearStart: nextYearStart,
          yearEnd: nextYearEnd,
          tags: Array.from(nextTags),
          posX: Math.round(n.position.x),
          posY: Math.round(n.position.y),
        };
        Object.assign(raw, updatedPatch);
        onUpdateNodeFields(n.id, updatedPatch);
      }

      if (directMoves.length > 0) {
        onBatchMove(directMoves);
      }

      if (touchedLaneNode) {
        void computeAutoLayout(nextRawNodes, edges, topics, years).then((updates) => {
          if (updates.length > 0) {
            onBatchMove(updates);
          }
        });
      }
    },
    [canEdit, nodes, edges, topics, years, laneMetrics, onUpdateNodeFields, onBatchMove],
  );

  const handleEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      if (!canEdit) return;
      for (const edge of deleted) {
        onDeleteEdge(edge.id);
      }
    },
    [canEdit, onDeleteEdge],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!canEdit || !connection.source || !connection.target) return;
      if (connection.source === connection.target) return;
      const sourceNode = rawNodeMap.get(connection.source);
      const id = `edge-${crypto.randomUUID().slice(0, 8)}`;
      const edge: FlowEdgeData = {
        id,
        projectId,
        sourceId: connection.source,
        targetId: connection.target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
        label: sourceNode?.kind === 'TOPIC' ? '산출' : '입력',
        frequency: 'PERIODIC',
        yearStart: sourceNode?.yearStart ?? 1,
        note: '',
      };
      onUpsertEdge(edge);
      selectEdge(id);
    },
    [canEdit, projectId, rawNodeMap, onUpsertEdge, selectEdge],
  );

  const handleReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      if (!canEdit || !newConnection.source || !newConnection.target) return;
      if (newConnection.source === newConnection.target) return;
      const existing = edges.find((e) => e.id === oldEdge.id);
      if (!existing) return;
      onUpsertEdge({
        ...existing,
        sourceId: newConnection.source,
        targetId: newConnection.target,
        sourceHandle: newConnection.sourceHandle ?? null,
        targetHandle: newConnection.targetHandle ?? null,
      });
    },
    [canEdit, edges, onUpsertEdge],
  );

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      if (!canEdit) return;
      const rawPayload = event.dataTransfer.getData('application/timeline-node');
      if (!rawPayload) return;

      const payload = JSON.parse(rawPayload) as {
        kind: FlowNodeData['kind'];
        dataTypeKey?: string;
        topicId?: string;
        label?: string;
      };
      const pos = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const id = `${payload.kind.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;

      const newNode: FlowNodeData = {
        id,
        projectId,
        kind: payload.kind,
        dataTypeKey: payload.kind === 'DATASET' ? payload.dataTypeKey ?? 'derived' : null,
        name:
          payload.kind === 'PLATFORM'
            ? '공통 플랫폼 영역'
            : payload.kind === 'TOPIC'
              ? payload.label || '새 연구주제'
              : `새 ${payload.label || '데이터'}`,
        topicId: payload.topicId ?? topics[0]?.id ?? null,
        ownerIds: [],
        yearStart: selectedYear ?? 1,
        yearEnd: selectedYear ? Math.min(5, selectedYear + 1) : 5,
        status: 'PLAN',
        securityLevel: 'INTERNAL',
        description: '',
        dataScale: '',
        dataFormat: '',
        tags: [],
        attrs: {},
        posX: Math.round(pos.x - 100),
        posY: Math.round(pos.y - 40),
        width: payload.kind === 'PLATFORM' ? 920 : undefined,
        height: payload.kind === 'PLATFORM' ? 520 : undefined,
      };
      onUpsertNode(newNode);
      selectNode(id);
      onSelectionChange([id], []);
    },
    [canEdit, screenToFlowPosition, projectId, topics, selectedYear, onUpsertNode, selectNode, onSelectionChange],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent) => {
      const flowPos = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      onCursorMove({ x: Math.round(flowPos.x), y: Math.round(flowPos.y) });
    },
    [screenToFlowPosition, onCursorMove],
  );

  return (
    <div
      ref={wrapperRef}
      className="relative h-full w-full flex-1 bg-slate-50"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => onCursorMove(null)}
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onNodeDragStart={handleNodeDragStart}
        onNodeDragStop={handleNodeDragStop}
        onEdgesDelete={handleEdgesDelete}
        onConnect={handleConnect}
        onReconnect={handleReconnect}
        edgesReconnectable={canEdit}
        reconnectRadius={24}
        connectionMode={ConnectionMode.Loose}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onNodeClick={(_e, node) => {
          selectNode(node.id);
          onSelectionChange([node.id], []);
        }}
        onEdgeClick={(_e, edge) => {
          selectEdge(edge.id);
          onSelectionChange([], [edge.id]);
        }}
        onPaneClick={() => {
          selectNode(null);
          onSelectionChange([], []);
        }}
        elevateNodesOnSelect={false}
        snapToGrid={snapToGrid}
        snapGrid={[16, 16]}
        fitView
        fitViewOptions={{ padding: 0.14 }}
        minZoom={0.2}
        maxZoom={2}
        deleteKeyCode={canEdit ? ['Backspace', 'Delete'] : null}
        nodesConnectable={canEdit}
        elementsSelectable
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="#cbd5e1" />
        <Controls data-export-ignore="true" showInteractive={false} />
        <MiniMap
          data-export-ignore="true"
          pannable
          zoomable
          nodeColor={(node) => {
            if (node.type === 'platform') return '#e2e8f0';
            if (node.type === 'topic') return '#2563eb';
            const raw = (node.data as { raw?: FlowNodeData }).raw;
            const dt = raw?.dataTypeKey ? dataTypeMap.get(raw.dataTypeKey) : null;
            return dt?.color || '#64748b';
          }}
        />
        <CursorOverlay peers={peers} localClientId={localClientId} />
      </ReactFlow>

      {selectedYear !== null && (
        <div
          data-export-ignore="true"
          className="pointer-events-none absolute left-4 top-3 z-20 rounded-full bg-blue-600/95 px-3 py-1 text-xs font-semibold text-white shadow"
        >
          {selectedYear}차년도 활성 흐름 강조 중
        </div>
      )}

      {flowHighlight && (
        <div
          data-export-ignore="true"
          className="pointer-events-none absolute right-4 top-3 z-20 rounded-full bg-amber-500/95 px-3 py-1 text-xs font-semibold text-white shadow"
        >
          상·하류 경로 강조 ({flowHighlight.nodeIds.size}개 노드 · {flowHighlight.edgeIds.size}개 흐름)
        </div>
      )}
    </div>
  );
}
