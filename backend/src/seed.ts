import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import * as Y from 'yjs';
import {
  AVATAR_COLORS,
  DEFAULT_DATA_TYPES,
  type DataTypeConfig,
  type FlowEdgeData,
  type FlowNodeData,
  type ResearchTopic,
} from '@timeline/shared';
import { execute, initDatabase, queryOne } from './db.js';
import { ensureSchema } from './schema.js';
import { populateDocFromData } from './ws/persistence.js';

export const PROJECT_ID = 'proj-demo-5yr';
export const PROJECT_NAME = '대사면역·한의변증 융합 가속노화 대응 디지털 양생 기술 개발';

const MEMBER_NAMES = [
  '진희정',
  '이영섭',
  '김익태',
  '김정균',
  '반효정',
  '문수정',
  '손윤희',
  '정경식',
  '백영화',
  '서복남',
  '박기현',
  '김상혁',
  '배광호',
] as const;

export const DEMO_USERS = MEMBER_NAMES.map((name, idx) => ({
  id: `user-m-${String(idx + 1).padStart(2, '0')}`,
  name,
  email: `member${String(idx + 1).padStart(2, '0')}@research.kr`,
  password: 'password123',
  avatarColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
  role: (idx === 0 ? 'OWNER' : 'EDITOR') as 'OWNER' | 'EDITOR',
}));

// Matching SwimlaneGridNode.tsx layout constants
const DIAG_PANEL_W = 282;
const DIAG_PANEL_GAP = 24;
const GRID_X = DIAG_PANEL_W + DIAG_PANEL_GAP; // 306
const HEADER_W = 156;
const COL_W = 310;
const ROW_H = 240;
const YEAR_H = 48;
const CARD_W = 220;

// colIdx: 0 = 기구축 데이터, 1..5 = 1~5차년도
const colX = (colIdx: number) =>
  Math.round(GRID_X + HEADER_W + colIdx * COL_W + (COL_W - CARD_W) / 2);
const laneY = (laneIdx: number, slot: 'center' | 'top' | 'bottom' = 'center') => {
  const base = YEAR_H + laneIdx * ROW_H;
  if (slot === 'top') return base + 14;
  if (slot === 'bottom') return base + 126;
  return base + 69;
};

export async function runSeedIfNeeded(force = false): Promise<void> {
  const existing = await queryOne<{ id: string }>(
    'SELECT id FROM projects WHERE id = ?',
    [PROJECT_ID],
  );
  if (existing && !force) {
    return;
  }

  const now = new Date().toISOString();

  for (const u of DEMO_USERS) {
    const found = await queryOne<{ id: string }>('SELECT id FROM users WHERE id = ?', [u.id]);
    if (!found) {
      const hash = await bcrypt.hash(u.password, 10);
      await execute(
        'INSERT INTO users (id, name, email, password_hash, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [u.id, u.name, u.email, hash, u.avatarColor, now],
      );
    } else {
      await execute(
        'UPDATE users SET name = ?, email = ?, avatar_color = ? WHERE id = ?',
        [u.name, u.email, u.avatarColor, u.id],
      );
    }
  }

  if (existing && force) {
    await execute('DELETE FROM projects WHERE id = ?', [PROJECT_ID]);
  }

  await execute(
    `INSERT INTO projects (id, name, description, period_start, period_end, years, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      PROJECT_ID,
      PROJECT_NAME,
      '좌측 독립 연계(가속노화 유형 진단 → 3대 유형) + 5개 연구주제 스윔레인(기구축 | 1~5차년도 2027~2031)',
      2027,
      2031,
      5,
      now,
      now,
    ],
  );

  for (const u of DEMO_USERS) {
    await execute(
      'INSERT INTO project_members (id, project_id, user_id, role) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), PROJECT_ID, u.id, u.role],
    );
  }

  const topics: ResearchTopic[] = [
    {
      id: 'topic-clinical',
      projectId: PROJECT_ID,
      name: '임상데이터',
      color: '#2563eb',
      ownerIds: [],
      description: 'KDCC·KoGES, MI-PI 핵심지표(1,000건), 웨어러블, 임상실증',
      sortOrder: 0,
    },
    {
      id: 'topic-genome',
      projectId: PROJECT_ID,
      name: '유전체',
      color: '#059669',
      ownerIds: [],
      description: 'GWAS·QTL, SNP 파이프라인, MVMR(4종), MI-PI PRS',
      sortOrder: 1,
    },
    {
      id: 'topic-llm',
      projectId: PROJECT_ID,
      name: '언어모델',
      color: '#7c3aed',
      ownerIds: [],
      description: '데이터쌍(10,000쌍)·KG, Bio-signal LM, XAI 예측·진단',
      sortOrder: 2,
    },
    {
      id: 'topic-yangsaeng',
      projectId: PROJECT_ID,
      name: '양생',
      color: '#d97706',
      ownerIds: [],
      description: '한의원전·CPG, 중재(10종)·Q&A(5,000쌍), 멀티 AI 에이전트',
      sortOrder: 3,
    },
    {
      id: 'topic-platform',
      projectId: PROJECT_ID,
      name: '플랫폼',
      color: '#0891b2',
      ownerIds: [],
      description: 'SOP·표준 메타데이터·통합 DW, 바이오마커 패널·프로토콜',
      sortOrder: 4,
    },
  ];

  for (const t of topics) {
    await execute(
      `INSERT INTO research_topics (id, project_id, name, color, owner_ids, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [t.id, PROJECT_ID, t.name, t.color, JSON.stringify(t.ownerIds), t.description, t.sortOrder],
    );
  }

  const dataTypes: DataTypeConfig[] = DEFAULT_DATA_TYPES.map((dt, idx) => ({
    id: `dt-${dt.key}`,
    projectId: PROJECT_ID,
    key: dt.key,
    label: dt.label,
    color: dt.color,
    icon: dt.icon,
    description: dt.description,
    isDefault: true,
    sortOrder: idx,
  }));

  for (const dt of dataTypes) {
    await execute(
      `INSERT INTO data_type_configs (id, project_id, type_key, label, color, icon, description, is_default, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [dt.id, PROJECT_ID, dt.key, dt.label, dt.color, dt.icon, dt.description, 1, dt.sortOrder],
    );
  }

  const nodes: FlowNodeData[] = [
    // === LEFT INDEPENDENT PANEL: 가속노화 유형 진단 기술과 연계 (내부에서만 연결) ===
    {
      id: 'diag-aging-tech',
      projectId: PROJECT_ID,
      kind: 'TOPIC',
      dataTypeKey: null,
      name: '가속노화 유형 진단 기술',
      topicId: null,
      ownerIds: [],
      yearStart: 1,
      yearEnd: 5,
      status: 'IN_PROGRESS',
      securityLevel: 'INTERNAL',
      description: '대사면역·한의변증 기반 가속노화 유형을 3가지(비기허·심기허·신기허)로 분류하는 연계 기술',
      dataScale: '',
      dataFormat: '',
      tags: ['연계영역', '유형진단'],
      attrs: {},
      posX: 30,
      posY: 78,
    },
    {
      id: 'type-spleen',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '비기허 (당대사손상)',
      topicId: null,
      ownerIds: [],
      yearStart: 1,
      yearEnd: 5,
      status: 'IN_PROGRESS',
      securityLevel: 'INTERNAL',
      description: 'Carb-Mito형(G-type): 당대사 손상, 혈당(CGM), 소변유기산, 당부하지수(GL), 식후 행동 패턴',
      dataScale: '유형 1',
      dataFormat: 'MI-PI G-type',
      tags: ['연계영역', '비기허', '당대사손상'],
      attrs: {},
      posX: 30,
      posY: 280,
    },
    {
      id: 'type-heart',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '심기허 (지방산대사손상)',
      topicId: null,
      ownerIds: [],
      yearStart: 1,
      yearEnd: 5,
      status: 'IN_PROGRESS',
      securityLevel: 'INTERNAL',
      description: 'Lipid-Mito형(L-type): 지방산대사 손상, 심박변이도(HRV), 혈압, DASH 식이, 수면 규칙화',
      dataScale: '유형 2',
      dataFormat: 'MI-PI L-type',
      tags: ['연계영역', '심기허', '지방산대사손상'],
      attrs: {},
      posX: 30,
      posY: 422,
    },
    {
      id: 'type-kidney',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '신기허 (미토콘드리아손상)',
      topicId: null,
      ownerIds: [],
      yearStart: 1,
      yearEnd: 5,
      status: 'IN_PROGRESS',
      securityLevel: 'INTERNAL',
      description: 'Mitochondrial형(M-type): 미토콘드리아 손상, 동맥경직도(PWV), hs-CRP, 식이염증지수(DII)',
      dataScale: '유형 3',
      dataFormat: 'MI-PI M-type',
      tags: ['연계영역', '신기허', '미토콘드리아손상'],
      attrs: {},
      posX: 30,
      posY: 564,
    },

    // === Lane 0: 임상데이터 (col 0 = 기구축, col 1..5 = 1~5차년도) ===
    {
      id: 'ds-kdcc',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'existing',
      name: 'KIOM 한의코호트 (KDCC)',
      topicId: 'topic-clinical',
      ownerIds: [],
      yearStart: 1,
      yearEnd: 3,
      status: 'DONE',
      securityLevel: 'SENSITIVE',
      description: '한의변증 32,000건, 임상역학 32,000건, 멀티오믹스(WGS 4,000·SNP 10,000), 라이프로그 1,500건',
      dataScale: '32,000건',
      dataFormat: 'SQL / VCF',
      tags: ['기구축열', 'Discovery'],
      attrs: {},
      posX: colX(0),
      posY: laneY(0, 'top'),
    },
    {
      id: 'ds-koges',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'existing',
      name: 'KoGES·K-NHANES 코호트',
      topicId: 'topic-clinical',
      ownerIds: [],
      yearStart: 1,
      yearEnd: 3,
      status: 'DONE',
      securityLevel: 'SENSITIVE',
      description: '한국인 유전체 역학 조사사업(독립 검증 Replication Set) 및 국민건강영양조사 임상·생체 정보',
      dataScale: '대규모 코호트',
      dataFormat: 'CSV / PLINK',
      tags: ['기구축열', 'Replication'],
      attrs: {},
      posX: colX(0),
      posY: laneY(0, 'bottom'),
    },
    {
      id: 'ds-mipi-core',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: 'MI-PI 가속노화 핵심지표 (1,000건)',
      topicId: 'topic-clinical',
      ownerIds: [],
      yearStart: 1,
      yearEnd: 3,
      status: 'IN_PROGRESS',
      securityLevel: 'SENSITIVE',
      description: '1차(200건)→2차(400건)→3차(400건) 누적 1,000건. IRB 승인·SOP 기반 3대 유형 통합 핵심지표',
      dataScale: '1,000건',
      dataFormat: 'FHIR / CSV',
      tags: ['1-2', '1-5', '1-10', 'IRB'],
      attrs: {},
      posX: colX(1),
      posY: laneY(0, 'center'),
    },
    {
      id: 'ds-wearable',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '웨어러블 생체신호·라이프로그',
      topicId: 'topic-clinical',
      ownerIds: [],
      yearStart: 2,
      yearEnd: 4,
      status: 'PLAN',
      securityLevel: 'SENSITIVE',
      description: 'CGM(혈당), HRV, 혈압, 동맥경직도(PWV), hs-CRP, 걸음수·수면·일주기리듬 시계열 데이터',
      dataScale: '고해상도 시계열',
      dataFormat: 'JSONL / TS',
      tags: ['CGM', 'HRV', 'PWV'],
      attrs: {},
      posX: colX(2),
      posY: laneY(0, 'center'),
    },
    {
      id: 'ds-clinical-trial',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '임상실증·앱 사용 로그 (50~100명)',
      topicId: 'topic-clinical',
      ownerIds: [],
      yearStart: 4,
      yearEnd: 5,
      status: 'PLAN',
      securityLevel: 'SENSITIVE',
      description: '만 65세 이상 8주 단일군 관찰연구. SUS/CSQ 만족도, 로그인·목표달성률·알림반응률·심층 인터뷰',
      dataScale: '50~100명',
      dataFormat: 'Parquet / Log',
      tags: ['2-7', '2-9', '1-18', 'SUS/CSQ'],
      attrs: {},
      posX: colX(4),
      posY: laneY(0, 'center'),
    },

    // === Lane 1: 유전체 ===
    {
      id: 'ds-gwas-public',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'existing',
      name: '국제 GWAS·멀티오믹스 DB',
      topicId: 'topic-genome',
      ownerIds: [],
      yearStart: 1,
      yearEnd: 2,
      status: 'IN_PROGRESS',
      securityLevel: 'PUBLIC',
      description: 'UK Biobank, FinnGen, CHARGE consortium(eQTL/pQTL/metQTL/mQTL), AI-Hub 공개 멀티모달 데이터',
      dataScale: '공개 코호트',
      dataFormat: 'VCF / Stat',
      tags: ['기구축열', '외부공개', 'QTL'],
      attrs: {},
      posX: colX(0),
      posY: laneY(1, 'center'),
    },
    {
      id: 'ds-snp-pipeline',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: 'MI-PI SNP 패널·연계 파이프라인',
      topicId: 'topic-genome',
      ownerIds: [],
      yearStart: 1,
      yearEnd: 2,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: 'F-통계량>10 도구변수(SNP) 목록 1종 및 UKB·FinnGen pQTL/metQTL 자동 연계 파이프라인 1식',
      dataScale: 'SNP 패널 1종',
      dataFormat: 'PLINK / Nextflow',
      tags: ['1-3', '도구변수', 'QTL'],
      attrs: {},
      posX: colX(1),
      posY: laneY(1, 'center'),
    },
    {
      id: 'ds-causal-net',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '인과 네트워크 모델 (4종)',
      topicId: 'topic-genome',
      ownerIds: [],
      yearStart: 2,
      yearEnd: 2,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: '에너지대사·심혈관·지질대사-면역 MVMR/Network MR 4종 및 PhenoAge/GrimAge 기여도 정량화',
      dataScale: '모델 4종',
      dataFormat: 'R / Report',
      tags: ['1-6', '1-7', 'MVMR'],
      attrs: {},
      posX: colX(2),
      posY: laneY(1, 'center'),
    },
    {
      id: 'ds-prs-map',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: 'MI-PI PRS · 통합 질환 취약성 지도',
      topicId: 'topic-genome',
      ownerIds: [],
      yearStart: 3,
      yearEnd: 5,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: '개인별 질환 취약성 점수 체계 및 KoGES 독립 코호트 재현성·Cross-Ancestry 검증 완료',
      dataScale: '모델 1종',
      dataFormat: 'PRS / Report',
      tags: ['1-11', '1-12', 'PRS'],
      attrs: {},
      posX: colX(3),
      posY: laneY(1, 'center'),
    },

    // === Lane 2: 언어모델 ===
    {
      id: 'ds-signal-pairs',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '신호-노화요인 데이터(10,000쌍)·KG',
      topicId: 'topic-llm',
      ownerIds: [],
      yearStart: 2,
      yearEnd: 2,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: '가속노화 요인-생체지표-한의변증 지식그래프 1건 및 매핑 데이터 1차 5,000→2차 누적 10,000쌍',
      dataScale: '10,000쌍',
      dataFormat: 'JSONL / Graph',
      tags: ['1-4', '1-8', '지식그래프'],
      attrs: {},
      posX: colX(2),
      posY: laneY(2, 'center'),
    },
    {
      id: 'ds-biosignal-lm',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '생체신호 언어모델 (Bio-signal LM)',
      topicId: 'topic-llm',
      ownerIds: [],
      yearStart: 3,
      yearEnd: 3,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: '체온·심박·가속도 인코더-디코더 기초 모델 및 Cross-modal Attention 기반 노화 모니터링 SW 모듈',
      dataScale: 'SW 모듈 1식',
      dataFormat: 'PyTorch / ONNX',
      tags: ['1-9', '1-13', 'AX'],
      attrs: {},
      posX: colX(3),
      posY: laneY(2, 'center'),
    },
    {
      id: 'ds-xai-model',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: 'XAI 가속노화 예측·진단 모델',
      topicId: 'topic-llm',
      ownerIds: [],
      yearStart: 4,
      yearEnd: 5,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: 'SHAP/EBM/TabNet 핵심 지표 검출 + 고위험군 분류(AUROC≥0.85, SW 등록, 특허 출원, 외부 플랫폼 연동)',
      dataScale: 'AUROC ≥ 0.85',
      dataFormat: 'API / SW등록',
      tags: ['1-15', '1-16', '1-17', '1-19'],
      attrs: {},
      posX: colX(4),
      posY: laneY(2, 'center'),
    },

    // === Lane 3: 양생 ===
    {
      id: 'ds-tkm-lit',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'existing',
      name: '한의원전·CPG·약차·생물DB',
      topicId: 'topic-yangsaeng',
      ownerIds: [],
      yearStart: 1,
      yearEnd: 3,
      status: 'IN_PROGRESS',
      securityLevel: 'PUBLIC',
      description: '한의표준임상진료지침(CPG), 고전문헌, PubChem·HMDB·TCMSP·KIOM 약용자원, GeneCards·DisGeNET·OMIM·KEGG',
      dataScale: '문헌·DB 통합',
      dataFormat: 'PDF / API',
      tags: ['기구축열', '문헌', 'CPG'],
      attrs: {},
      posX: colX(0),
      posY: laneY(3, 'center'),
    },
    {
      id: 'ds-qa-corpus',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '중재 시나리오(10종)·Q&A(5,000쌍)',
      topicId: 'topic-yangsaeng',
      ownerIds: [],
      yearStart: 2,
      yearEnd: 5,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: '식이(GL/DASH/DII)·약차·도인안교·기거양생 시나리오 10종+, Q&A 말뭉치 5,000쌍+(5차년도 업데이트)',
      dataScale: '5,000쌍+',
      dataFormat: 'JSONL / KG',
      tags: ['2-1', '2-3', '2-5', '2-10'],
      attrs: {},
      posX: colX(2),
      posY: laneY(3, 'top'),
    },
    {
      id: 'ds-simulation',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '가속노화-양생 시뮬레이션 SW',
      topicId: 'topic-yangsaeng',
      ownerIds: [],
      yearStart: 2,
      yearEnd: 2,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: '대사면역 중심 가속노화-양생 시뮬레이션 설계(1차) 및 프로그램 등록(2차)',
      dataScale: 'SW 1건',
      dataFormat: 'Python / Sim',
      tags: ['2-2', '2-4', '시뮬레이션'],
      attrs: {},
      posX: colX(2),
      posY: laneY(3, 'bottom'),
    },
    {
      id: 'ds-multi-agent',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '멀티 AI 에이전트 양생 코칭',
      topicId: 'topic-yangsaeng',
      ownerIds: [],
      yearStart: 4,
      yearEnd: 5,
      status: 'PLAN',
      securityLevel: 'INTERNAL',
      description: 'LLM+RAG, 모니터링·양생·소통 에이전트 협력, 강화학습(RL) 기반 동적·적응형 중재(국내 특허 등록)',
      dataScale: 'Agentic AI',
      dataFormat: 'REST / Agent',
      tags: ['2-6', '2-8', '2-11', 'RL/RAG'],
      attrs: {},
      posX: colX(4),
      posY: laneY(3, 'center'),
    },

    // === Lane 4: 플랫폼 ===
    {
      id: 'ds-meta-dw',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '표준 메타데이터·데이터 웨어하우스',
      topicId: 'topic-platform',
      ownerIds: [],
      yearStart: 1,
      yearEnd: 5,
      status: 'IN_PROGRESS',
      securityLevel: 'INTERNAL',
      description: '전주기 품질 보고서(결측≤5%), 코드북, MI-PI·라이프로그 통합 표준 웨어하우스',
      dataScale: '통합 DW',
      dataFormat: 'Parquet / SQL',
      tags: ['1-1', 'SOP', '품질관리'],
      attrs: {},
      posX: colX(1),
      posY: laneY(4, 'center'),
    },
    {
      id: 'ds-biomarker-panel',
      projectId: PROJECT_ID,
      kind: 'DATASET',
      dataTypeKey: 'derived',
      name: '디지털 바이오마커 패널·프로토콜',
      topicId: 'topic-platform',
      ownerIds: [],
      yearStart: 4,
      yearEnd: 5,
      status: 'PLAN',
      securityLevel: 'PUBLIC',
      description: '3대 가속노화 유형별 1차 지표 패널 확정 및 3종 이상 웨어러블 수집·전처리 표준 프로토콜 1종',
      dataScale: '패널 4종',
      dataFormat: 'PDF / OpenAPI',
      tags: ['1-14', '표준프로토콜'],
      attrs: {},
      posX: colX(4),
      posY: laneY(4, 'center'),
    },
  ];

  const edges: FlowEdgeData[] = [
    // Left independent panel: internal arrows ONLY (no arrow crosses into main grid!)
    { id: 'e-diag-1', projectId: PROJECT_ID, sourceId: 'diag-aging-tech', targetId: 'type-spleen', label: '유형 1 분류', frequency: 'ONCE', yearStart: 1, note: 'G-type' },
    { id: 'e-diag-2', projectId: PROJECT_ID, sourceId: 'diag-aging-tech', targetId: 'type-heart', label: '유형 2 분류', frequency: 'ONCE', yearStart: 1, note: 'L-type' },
    { id: 'e-diag-3', projectId: PROJECT_ID, sourceId: 'diag-aging-tech', targetId: 'type-kidney', label: '유형 3 분류', frequency: 'ONCE', yearStart: 1, note: 'M-type' },

    // Main grid: 기구축 -> 1~5차년도 (clean left-to-right flow)
    { id: 'e-1', projectId: PROJECT_ID, sourceId: 'ds-kdcc', targetId: 'ds-mipi-core', label: 'Discovery 정제', frequency: 'ONCE', yearStart: 1, note: '결측≤5%' },
    { id: 'e-2', projectId: PROJECT_ID, sourceId: 'ds-koges', targetId: 'ds-prs-map', label: '독립 재현성 검증', frequency: 'ONCE', yearStart: 3, note: 'Replication Set' },
    { id: 'e-3', projectId: PROJECT_ID, sourceId: 'ds-kdcc', targetId: 'ds-meta-dw', label: '표준화 적재', frequency: 'PERIODIC', yearStart: 1, note: 'SOP 코드북' },
    { id: 'e-4', projectId: PROJECT_ID, sourceId: 'ds-mipi-core', targetId: 'ds-wearable', label: '핵심지표 연계', frequency: 'PERIODIC', yearStart: 2, note: '' },

    { id: 'e-5', projectId: PROJECT_ID, sourceId: 'ds-gwas-public', targetId: 'ds-snp-pipeline', label: 'GWAS·QTL 입력', frequency: 'ONCE', yearStart: 1, note: 'UKB·FinnGen' },
    { id: 'e-6', projectId: PROJECT_ID, sourceId: 'ds-snp-pipeline', targetId: 'ds-causal-net', label: 'MVMR 분석', frequency: 'ONCE', yearStart: 2, note: '유전→단백→대사' },
    { id: 'e-7', projectId: PROJECT_ID, sourceId: 'ds-causal-net', targetId: 'ds-prs-map', label: '1·2단계 MR 검증', frequency: 'ONCE', yearStart: 3, note: 'PhenoAge/GrimAge' },
    { id: 'e-8', projectId: PROJECT_ID, sourceId: 'ds-prs-map', targetId: 'ds-xai-model', label: '유전위험도 통합', frequency: 'ONCE', yearStart: 4, note: '고위험군 선별' },

    { id: 'e-9', projectId: PROJECT_ID, sourceId: 'ds-mipi-core', targetId: 'ds-signal-pairs', label: '임상 맥락 매핑', frequency: 'PERIODIC', yearStart: 2, note: '누적 10,000쌍' },
    { id: 'e-10', projectId: PROJECT_ID, sourceId: 'ds-wearable', targetId: 'ds-signal-pairs', label: '생체신호 페어링', frequency: 'REALTIME', yearStart: 2, note: '' },
    { id: 'e-11', projectId: PROJECT_ID, sourceId: 'ds-signal-pairs', targetId: 'ds-biosignal-lm', label: '기초모델 학습', frequency: 'ONCE', yearStart: 3, note: 'Encoder-Decoder' },
    { id: 'e-12', projectId: PROJECT_ID, sourceId: 'ds-biosignal-lm', targetId: 'ds-xai-model', label: '모니터링 통합', frequency: 'REALTIME', yearStart: 4, note: 'SHAP·EBM·TabNet' },

    { id: 'e-13', projectId: PROJECT_ID, sourceId: 'ds-tkm-lit', targetId: 'ds-qa-corpus', label: 'AX 전환·말뭉치', frequency: 'PERIODIC', yearStart: 2, note: '시나리오10·Q&A5,000' },
    { id: 'e-14', projectId: PROJECT_ID, sourceId: 'ds-tkm-lit', targetId: 'ds-simulation', label: '기전·중재 설계', frequency: 'ONCE', yearStart: 2, note: '대사면역 중심' },
    { id: 'e-15', projectId: PROJECT_ID, sourceId: 'ds-qa-corpus', targetId: 'ds-multi-agent', label: 'RAG 지식연계', frequency: 'PERIODIC', yearStart: 4, note: '환각 방지' },
    { id: 'e-16', projectId: PROJECT_ID, sourceId: 'ds-simulation', targetId: 'ds-multi-agent', label: '중재 최적화', frequency: 'ONCE', yearStart: 4, note: '' },

    { id: 'e-17', projectId: PROJECT_ID, sourceId: 'ds-meta-dw', targetId: 'ds-biomarker-panel', label: '패널·프로토콜 확정', frequency: 'ONCE', yearStart: 4, note: '웨어러블 3종+' },
    { id: 'e-18', projectId: PROJECT_ID, sourceId: 'ds-meta-dw', targetId: 'ds-qa-corpus', label: '표준 데이터 연계', frequency: 'PERIODIC', yearStart: 2, note: 'MI-PI·라이프로그' },
    { id: 'e-19', projectId: PROJECT_ID, sourceId: 'ds-biomarker-panel', targetId: 'ds-xai-model', label: '핵심지표 적용', frequency: 'ONCE', yearStart: 4, note: 'AUROC ≥ 0.85' },

    { id: 'e-20', projectId: PROJECT_ID, sourceId: 'ds-xai-model', targetId: 'ds-clinical-trial', label: '선별·실증 적용', frequency: 'PERIODIC', yearStart: 4, note: '만 65세+ 8주' },
    { id: 'e-21', projectId: PROJECT_ID, sourceId: 'ds-multi-agent', targetId: 'ds-clinical-trial', label: '맞춤 양생 코칭', frequency: 'REALTIME', yearStart: 4, note: 'SUS/CSQ 평가' },
    { id: 'e-22', projectId: PROJECT_ID, sourceId: 'ds-clinical-trial', targetId: 'ds-multi-agent', label: 'RL Reward 피드백', frequency: 'PERIODIC', yearStart: 4, note: '동적 튜닝' },
  ];

  const doc = new Y.Doc();
  populateDocFromData(doc, { nodes, edges, topics, dataTypes }, true);
  const state = Y.encodeStateAsUpdate(doc);
  doc.destroy();

  await execute('UPDATE projects SET yjs_state = ? WHERE id = ?', [Buffer.from(state), PROJECT_ID]);

  for (const node of nodes) {
    await execute(
      `INSERT INTO flow_nodes (
        id, project_id, kind, data_type_key, name, topic_id, owner_ids,
        year_start, year_end, status, security_level, description,
        data_scale, data_format, tags, attrs, pos_x, pos_y, width, height, parent_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        node.id,
        PROJECT_ID,
        node.kind,
        node.dataTypeKey,
        node.name,
        node.topicId,
        JSON.stringify(node.ownerIds),
        node.yearStart,
        node.yearEnd,
        node.status,
        node.securityLevel,
        node.description,
        node.dataScale,
        node.dataFormat,
        JSON.stringify(node.tags),
        JSON.stringify(node.attrs),
        node.posX,
        node.posY,
        node.width ?? null,
        node.height ?? null,
        node.parentId ?? null,
      ],
    );
  }

  for (const edge of edges) {
    await execute(
      `INSERT INTO flow_edges (id, project_id, source_id, target_id, label, frequency, year_start, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [edge.id, PROJECT_ID, edge.sourceId, edge.targetId, edge.label, edge.frequency, edge.yearStart, edge.note],
    );
  }

  await execute(
    `INSERT INTO snapshots (id, project_id, name, description, doc_state, summary_json, created_by_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'snap-init',
      PROJECT_ID,
      '기구축 열 통합 + 독립 진단 연계 패널',
      '좌측 독립(가속노화 유형 진단 → 3대 유형) + 5개 레인(기구축 | 1~5차년도 2027~2031)',
      Buffer.from(state),
      JSON.stringify({ nodeCount: nodes.length, edgeCount: edges.length }),
      'user-m-01',
      now,
    ],
  );
}

const isDirectRun = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectRun) {
  initDatabase()
    .then(() => ensureSchema())
    .then(() => runSeedIfNeeded(true))
    .then(() => {
      console.log(`Seed completed: "${PROJECT_NAME}" (independent diag + existing col + 5 lanes) ready.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
