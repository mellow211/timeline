import type {
  EdgeFrequency,
  FlowStatus,
  ProjectRole,
  SecurityLevel,
} from './types.js';

export interface DefaultDataType {
  key: string;
  label: string;
  color: string;
  icon: string;
  description: string;
}

export const DEFAULT_DATA_TYPES: DefaultDataType[] = [
  {
    key: 'existing',
    label: '기구축 데이터',
    color: '#475569',
    icon: 'database',
    description: '과제 시작 전에 이미 구축되어 있는 데이터 (기관 보유 DB, 공공데이터)',
  },
  {
    key: 'used',
    label: '사용 데이터',
    color: '#2563eb',
    icon: 'download',
    description: '연구주제가 입력으로 사용하는 외부 또는 타 주제 데이터',
  },
  {
    key: 'derived',
    label: '도출 데이터',
    color: '#7c3aed',
    icon: 'layers',
    description: '연구·분석의 결과로 나오는 2차 데이터 (모델, 지표, 표준안)',
  },
];

export const DATA_TYPE_ICON_OPTIONS = [
  { key: 'database', label: '데이터베이스' },
  { key: 'download', label: '입력/수집' },
  { key: 'sparkles', label: '신규 생성' },
  { key: 'layers', label: '도출/결과' },
  { key: 'file-text', label: '문서/표준' },
  { key: 'cpu', label: '모델/AI' },
  { key: 'activity', label: '실시간/센서' },
  { key: 'shield', label: '보안/임상' },
] as const;

export const FLOW_STATUS_META: Record<FlowStatus, { label: string; color: string; bg: string }> = {
  PLAN: { label: '계획', color: '#475569', bg: '#f1f5f9' },
  IN_PROGRESS: { label: '진행', color: '#1d4ed8', bg: '#dbeafe' },
  DONE: { label: '완료', color: '#047857', bg: '#d1fae5' },
};

export const SECURITY_LEVEL_META: Record<SecurityLevel, { label: string; color: string; bg: string }> = {
  PUBLIC: { label: '공개', color: '#047857', bg: '#ecfdf5' },
  INTERNAL: { label: '내부', color: '#b45309', bg: '#fffbeb' },
  SENSITIVE: { label: '민감', color: '#b91c1c', bg: '#fef2f2' },
};

export const EDGE_FREQUENCY_META: Record<EdgeFrequency, { label: string }> = {
  ONCE: { label: '1회' },
  PERIODIC: { label: '정기' },
  REALTIME: { label: '실시간' },
};

export const ROLE_META: Record<ProjectRole, { label: string; description: string }> = {
  OWNER: { label: '소유자', description: '모든 권한 및 멤버·데이터 유형 관리' },
  EDITOR: { label: '편집자', description: '노드·엣지 편집, 스냅샷, 댓글' },
  COMMENTER: { label: '댓글러', description: '조회 및 댓글 작성' },
  VIEWER: { label: '뷰어', description: '읽기 전용' },
};

export const TOPIC_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#e11d48',
  '#0891b2',
  '#4f46e5',
  '#65a30d',
];

export const AVATAR_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#e11d48',
  '#0891b2',
  '#4f46e5',
  '#dc2626',
];
