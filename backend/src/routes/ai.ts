import { Router } from 'express';
import { queryAll, queryOne } from '../db.js';
import { env } from '../env.js';
import { requireAuth, requireProjectRole } from '../middleware/auth.js';
import { getRoomData } from '../ws/yjsServer.js';

export const aiRouter = Router({ mergeParams: true });

aiRouter.use(requireAuth);

export type AiAction =
  | {
      type: 'add_node';
      node: {
        id?: string;
        kind?: 'DATASET' | 'TOPIC';
        dataTypeKey?: string;
        name: string;
        topicId?: string | null;
        ownerIds?: string[];
        yearStart?: number;
        yearEnd?: number;
        status?: 'PLAN' | 'IN_PROGRESS' | 'DONE';
        securityLevel?: 'PUBLIC' | 'INTERNAL' | 'SENSITIVE';
        description?: string;
        dataScale?: string;
        dataFormat?: string;
        tags?: string[];
      };
    }
  | {
      type: 'update_node';
      id: string;
      patch: Record<string, unknown>;
    }
  | {
      type: 'delete_node';
      id: string;
    }
  | {
      type: 'add_edge';
      edge: {
        sourceId: string;
        targetId: string;
        sourceHandle?: string | null;
        targetHandle?: string | null;
        label?: string;
        frequency?: 'ONCE' | 'PERIODIC' | 'REALTIME';
        yearStart?: number;
        note?: string;
      };
    }
  | {
      type: 'update_edge';
      id: string;
      patch: Record<string, unknown>;
    }
  | {
      type: 'delete_edge';
      id: string;
    };

aiRouter.post('/', requireProjectRole('EDITOR'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const { prompt } = req.body ?? {};

  if (!prompt || !String(prompt).trim()) {
    res.status(400).json({ error: '수정 요청 내용을 입력해 주세요.' });
    return;
  }

  if (!env.geminiApiKey) {
    res.status(400).json({
      error:
        'GEMINI_API_KEY가 설정되지 않았습니다. Render(또는 로컬 .env) 환경 변수에 Google AI Studio 무료 API 키를 등록한 뒤 다시 시도해 주세요.',
    });
    return;
  }

  const [project, data, memberRows] = await Promise.all([
    queryOne<{ name: string; years: number; period_start: number; period_end: number }>(
      'SELECT name, years, period_start, period_end FROM projects WHERE id = ?',
      [projectId],
    ),
    getRoomData(projectId),
    queryAll<{ id: string; name: string }>(
      `SELECT u.id, u.name
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = ?`,
      [projectId],
    ),
  ]);

  const context = {
    project: {
      name: project?.name,
      years: project?.years ?? 5,
      periodStart: project?.period_start ?? 2027,
      periodEnd: project?.period_end ?? 2031,
    },
    members: memberRows,
    topics: data.topics.map((t) => ({ id: t.id, name: t.name })),
    dataTypes: data.dataTypes.map((d) => ({ key: d.key, label: d.label })),
    nodes: data.nodes.map((n) => ({
      id: n.id,
      kind: n.kind,
      name: n.name,
      dataTypeKey: n.dataTypeKey,
      topicId: n.topicId,
      ownerIds: n.ownerIds,
      yearStart: n.yearStart,
      yearEnd: n.yearEnd,
      status: n.status,
      securityLevel: n.securityLevel,
      description: n.description,
      tags: n.tags,
    })),
    edges: data.edges.map((e) => ({
      id: e.id,
      sourceId: e.sourceId,
      targetId: e.targetId,
      label: e.label,
      frequency: e.frequency,
      yearStart: e.yearStart,
    })),
  };

  const systemInstruction = `당신은 연구 데이터 흐름도 공동 편집 웹서비스의 AI 도우미입니다.
사용자의 자연어 수정 요청과 현재 그래프 상태(JSON)를 보고, 반드시 아래 JSON 스키마로만 응답하세요. 설명 텍스트나 마크다운 코드블록은 절대 포함하지 마세요.

{
  "summary": "변경 내용 한국어 한두 줄 요약",
  "actions": [
    {
      "type": "add_node",
      "node": {
        "id": "선택: 다른 add_edge에서 참조할 임시 id (예: new-metabolome)",
        "kind": "DATASET",
        "dataTypeKey": "existing | used | derived 중 존재하는 key",
        "name": "노드 이름",
        "topicId": "topics 목록의 id 또는 null",
        "ownerIds": ["members 목록의 id"],
        "yearStart": 1,
        "yearEnd": 5,
        "status": "PLAN | IN_PROGRESS | DONE",
        "securityLevel": "PUBLIC | INTERNAL | SENSITIVE",
        "description": "간략 설명",
        "tags": []
      }
    },
    {
      "type": "update_node",
      "id": "기존 node id",
      "patch": { "변경할 필드만" }
    },
    {
      "type": "delete_node",
      "id": "기존 node id"
    },
    {
      "type": "add_edge",
      "edge": {
        "sourceId": "출발 node id (또는 위 add_node의 임시 id)",
        "targetId": "도착 node id (또는 위 add_node의 임시 id)",
        "label": "흐름 설명",
        "frequency": "ONCE | PERIODIC | REALTIME",
        "yearStart": 1,
        "note": ""
      }
    },
    {
      "type": "update_edge",
      "id": "기존 edge id",
      "patch": { "변경할 필드만" }
    },
    {
      "type": "delete_edge",
      "id": "기존 edge id"
    }
  ]
}

규칙:
- 존재하는 topicId, dataTypeKey, member id, node id, edge id만 사용하세요.
- 사용자가 담당자 이름을 언급하면 members에서 id로 매핑하세요.
- 좌측 독립 패널 노드(tags에 "연계영역" 포함)는 사용자가 명시하지 않으면 건드리지 마세요.
- dataTypeKey로 "existing"(기구축)을 새로 만들거나 옮길 때는 yearStart는 1로 두세요.
- 사용자가 요청하지 않은 노드는 절대 삭제하거나 변경하지 마세요.`;

  const model = env.geminiModel || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  try {
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `현재 그래프 상태:\n${JSON.stringify(context)}\n\n사용자 수정 요청:\n${String(prompt).trim()}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    const geminiJson = (await geminiRes.json()) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    if (!geminiRes.ok) {
      res.status(502).json({
        error: `Gemini API 호출 실패: ${geminiJson.error?.message || geminiRes.status}`,
      });
      return;
    }

    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned) as { summary?: string; actions?: AiAction[] };
    const actions = Array.isArray(parsed.actions) ? parsed.actions : [];

    res.json({
      model,
      summary: parsed.summary || '수정 제안이 생성되었습니다.',
      actions,
    });
  } catch (err) {
    console.error('[AI Edit Error]', err);
    res.status(500).json({
      error: `AI 응답을 해석하는 중 오류가 발생했습니다: ${(err as Error).message}`,
    });
  }
});
