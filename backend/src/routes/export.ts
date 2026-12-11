import { Router } from 'express';
import ExcelJS from 'exceljs';
import {
  EDGE_FREQUENCY_META,
  FLOW_STATUS_META,
  SECURITY_LEVEL_META,
  validateFlowGraph,
} from '@timeline/shared';
import { queryAll, queryOne } from '../db.js';
import { requireAuth, requireProjectRole } from '../middleware/auth.js';
import { getRoomData } from '../ws/yjsServer.js';

export const exportRouter = Router({ mergeParams: true });

exportRouter.use(requireAuth);

exportRouter.get('/json', requireProjectRole('VIEWER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const project = await queryOne<Record<string, unknown>>(
    'SELECT id, name, description, period_start, period_end, years FROM projects WHERE id = ?',
    [projectId],
  );
  const data = await getRoomData(projectId);
  const issues = validateFlowGraph(data.nodes, data.edges);

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="research-flow-${projectId.slice(0, 8)}.json"`,
  );
  res.send(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        project,
        ...data,
        validationIssues: issues,
      },
      null,
      2,
    ),
  );
});

exportRouter.get('/excel', requireProjectRole('VIEWER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const project = await queryOne<{ name: string; period_start: number; period_end: number; years: number }>(
    'SELECT name, period_start, period_end, years FROM projects WHERE id = ?',
    [projectId],
  );
  const memberRows = await queryAll<{ id: string; name: string }>(
    `SELECT u.id, u.name
     FROM project_members pm
     JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = ?`,
    [projectId],
  );
  const userNameMap = new Map(memberRows.map((m) => [m.id, m.name]));

  const data = await getRoomData(projectId);
  const topicMap = new Map(data.topics.map((t) => [t.id, t.name]));
  const typeMap = new Map(data.dataTypes.map((dt) => [dt.key, dt.label]));
  const nodeNameMap = new Map(data.nodes.map((n) => [n.id, n.name]));

  const workbook = new ExcelJS.Workbook();
  workbook.creator = '연구 데이터 흐름도 웹서비스';
  workbook.created = new Date();

  const headerStyle = (row: ExcelJS.Row) => {
    row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    row.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' },
    };
    row.alignment = { vertical: 'middle', horizontal: 'center' };
    row.height = 24;
  };

  // Sheet 1: Nodes
  const nodeSheet = workbook.addWorksheet('노드 목록');
  nodeSheet.columns = [
    { header: '노드명', key: 'name', width: 26 },
    { header: '구분', key: 'kind', width: 14 },
    { header: '데이터 유형', key: 'dataType', width: 16 },
    { header: '소속 연구주제', key: 'topic', width: 22 },
    { header: '담당자', key: 'owners', width: 22 },
    { header: '시작 연차', key: 'yearStart', width: 10 },
    { header: '종료 연차', key: 'yearEnd', width: 10 },
    { header: '상태', key: 'status', width: 10 },
    { header: '보안등급', key: 'security', width: 12 },
    { header: '규모', key: 'scale', width: 14 },
    { header: '형식', key: 'format', width: 14 },
    { header: '태그', key: 'tags', width: 22 },
    { header: '설명', key: 'description', width: 38 },
  ];
  headerStyle(nodeSheet.getRow(1));

  const kindLabel = (k: string) =>
    k === 'PLATFORM' ? '플랫폼' : k === 'TOPIC' ? '연구주제' : '데이터';

  for (const node of data.nodes) {
    nodeSheet.addRow({
      name: node.name,
      kind: kindLabel(node.kind),
      dataType: node.dataTypeKey ? typeMap.get(node.dataTypeKey) ?? node.dataTypeKey : '-',
      topic: node.topicId ? topicMap.get(node.topicId) ?? '-' : '-',
      owners: (node.ownerIds ?? []).map((id) => userNameMap.get(id) ?? id).join(', '),
      yearStart: `${node.yearStart}차년도`,
      yearEnd: `${node.yearEnd}차년도`,
      status: FLOW_STATUS_META[node.status]?.label ?? node.status,
      security: SECURITY_LEVEL_META[node.securityLevel]?.label ?? node.securityLevel,
      scale: node.dataScale || '-',
      format: node.dataFormat || '-',
      tags: (node.tags ?? []).join(', '),
      description: node.description || '',
    });
  }

  // Sheet 2: Edges
  const edgeSheet = workbook.addWorksheet('흐름(엣지) 목록');
  edgeSheet.columns = [
    { header: '출발 노드', key: 'source', width: 26 },
    { header: '도착 노드', key: 'target', width: 26 },
    { header: '흐름 설명', key: 'label', width: 28 },
    { header: '주기', key: 'frequency', width: 12 },
    { header: '시작 연차', key: 'yearStart', width: 12 },
    { header: '비고', key: 'note', width: 36 },
  ];
  headerStyle(edgeSheet.getRow(1));

  for (const edge of data.edges) {
    edgeSheet.addRow({
      source: nodeNameMap.get(edge.sourceId) ?? edge.sourceId,
      target: nodeNameMap.get(edge.targetId) ?? edge.targetId,
      label: edge.label || '-',
      frequency: EDGE_FREQUENCY_META[edge.frequency]?.label ?? edge.frequency,
      yearStart: `${edge.yearStart}차년도`,
      note: edge.note || '',
    });
  }

  // Sheet 3: Yearly Summary
  const summarySheet = workbook.addWorksheet('연차별 요약');
  const years = project?.years ?? 5;
  summarySheet.columns = [
    { header: '연차', key: 'year', width: 14 },
    { header: '활성 노드 수', key: 'activeNodes', width: 14 },
    { header: '신규 데이터 수', key: 'newDatasets', width: 16 },
    ...data.dataTypes.map((dt) => ({ header: dt.label, key: `dt_${dt.key}`, width: 16 })),
  ];
  headerStyle(summarySheet.getRow(1));

  for (let y = 1; y <= years; y++) {
    const datasets = data.nodes.filter((n) => n.kind === 'DATASET');
    const row: Record<string, string | number> = {
      year: `${y}차년도 (${(project?.period_start ?? 2026) + y - 1})`,
      activeNodes: data.nodes.filter((n) => n.kind !== 'PLATFORM' && n.yearStart <= y && y <= n.yearEnd).length,
      newDatasets: datasets.filter((n) => n.yearStart === y).length,
    };
    for (const dt of data.dataTypes) {
      row[`dt_${dt.key}`] = datasets.filter((n) => n.dataTypeKey === dt.key && n.yearStart === y).length;
    }
    summarySheet.addRow(row);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="research-data-flow-${projectId.slice(0, 8)}.xlsx"`,
  );
  res.send(Buffer.from(buffer));
});
