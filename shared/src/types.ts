export type ProjectRole = 'OWNER' | 'EDITOR' | 'COMMENTER' | 'VIEWER';

export type NodeKind = 'PLATFORM' | 'TOPIC' | 'DATASET';

export type FlowStatus = 'PLAN' | 'IN_PROGRESS' | 'DONE';

export type SecurityLevel = 'PUBLIC' | 'INTERNAL' | 'SENSITIVE';

export type EdgeFrequency = 'ONCE' | 'PERIODIC' | 'REALTIME';

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  periodStart: number;
  periodEnd: number;
  years: number;
  createdAt: string;
  updatedAt: string;
  myRole?: ProjectRole;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: ProjectRole;
  user: UserSummary;
}

export interface ResearchTopic {
  id: string;
  projectId: string;
  name: string;
  color: string;
  ownerIds: string[];
  description: string;
  sortOrder: number;
}

export interface DataTypeConfig {
  id: string;
  projectId: string;
  key: string;
  label: string;
  color: string;
  icon: string;
  description: string;
  isDefault: boolean;
  sortOrder: number;
}

export interface FlowNodeData {
  id: string;
  projectId: string;
  kind: NodeKind;
  dataTypeKey: string | null;
  name: string;
  topicId: string | null;
  ownerIds: string[];
  yearStart: number;
  yearEnd: number;
  status: FlowStatus;
  securityLevel: SecurityLevel;
  description: string;
  dataScale: string;
  dataFormat: string;
  tags: string[];
  attrs: Record<string, unknown>;
  posX: number;
  posY: number;
  width?: number;
  height?: number;
  parentId?: string | null;
}

export interface FlowEdgeData {
  id: string;
  projectId: string;
  sourceId: string;
  targetId: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label: string;
  frequency: EdgeFrequency;
  yearStart: number;
  note: string;
}

export interface CommentItem {
  id: string;
  projectId: string;
  targetType: 'NODE' | 'EDGE';
  targetId: string;
  parentId: string | null;
  authorId: string;
  author: UserSummary;
  body: string;
  mentions: string[];
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SnapshotSummary {
  id: string;
  projectId: string;
  name: string;
  description: string;
  nodeCount: number;
  edgeCount: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export interface SnapshotDiff {
  from: { id: string; name: string };
  to: { id: string; name: string };
  addedNodes: Array<{ id: string; name: string; kind: NodeKind }>;
  removedNodes: Array<{ id: string; name: string; kind: NodeKind }>;
  modifiedNodes: Array<{ id: string; name: string; fields: string[] }>;
  addedEdges: Array<{ id: string; sourceId: string; targetId: string; label: string }>;
  removedEdges: Array<{ id: string; sourceId: string; targetId: string; label: string }>;
  modifiedEdges: Array<{ id: string; label: string; fields: string[] }>;
}

export interface AwarenessState {
  userId: string;
  name: string;
  color: string;
  cursor: { x: number; y: number } | null;
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
}

export interface ValidationIssue {
  id: string;
  type: 'ORPHAN' | 'UNUSED_DERIVED' | 'UNSOURCED_USED' | 'YEAR_INVERSION';
  severity: 'warning' | 'error';
  message: string;
  nodeId?: string;
  edgeId?: string;
}
