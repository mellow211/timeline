import { useState } from 'react';
import { FileCode2, FileImage, FileSpreadsheet, FileText, X } from 'lucide-react';
import { downloadFile } from '../../api/client';
import {
  exportCanvasAsPdf,
  exportCanvasAsPng,
  exportCanvasAsSvg,
} from '../../utils/exportImage';

interface ExportModalProps {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

export function ExportModal({ projectId, projectName, onClose }: ExportModalProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const safeName = projectName.replace(/[^\w가-힣-]+/g, '_').slice(0, 40) || 'research-flow';

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError('');
    try {
      await fn();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const items = [
    {
      key: 'png',
      title: 'PNG 이미지',
      desc: '현재 캔버스 화면을 고해상도 PNG(2x)로 저장',
      icon: <FileImage className="h-5 w-5 text-blue-600" />,
      action: () => exportCanvasAsPng(`${safeName}.png`),
    },
    {
      key: 'svg',
      title: 'SVG 벡터',
      desc: '확대해도 깨지지 않는 벡터 다이어그램으로 저장',
      icon: <FileCode2 className="h-5 w-5 text-violet-600" />,
      action: () => exportCanvasAsSvg(`${safeName}.svg`),
    },
    {
      key: 'pdf',
      title: 'PDF 문서',
      desc: '보고서·계획서 첨부용 PDF로 저장',
      icon: <FileText className="h-5 w-5 text-rose-600" />,
      action: () => exportCanvasAsPdf(`${safeName}.pdf`),
    },
    {
      key: 'excel',
      title: 'Excel (.xlsx)',
      desc: '노드 목록, 흐름(엣지) 목록, 연차별 요약 시트 포함',
      icon: <FileSpreadsheet className="h-5 w-5 text-emerald-600" />,
      action: () =>
        downloadFile(`/api/projects/${projectId}/export/excel`, `${safeName}.xlsx`),
    },
    {
      key: 'json',
      title: 'JSON 데이터',
      desc: '전체 노드·엣지·연구주제·검증 경고 구조화 데이터',
      icon: <FileCode2 className="h-5 w-5 text-slate-600" />,
      action: () =>
        downloadFile(`/api/projects/${projectId}/export/json`, `${safeName}.json`),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">흐름도 · 데이터 내보내기</h2>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 p-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {items.map((item) => (
            <button
              key={item.key}
              disabled={busy !== null}
              onClick={() => run(item.key, item.action)}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/50 disabled:opacity-50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50">
                {item.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900">{item.title}</div>
                <div className="text-[11px] text-slate-500">{item.desc}</div>
              </div>
              {busy === item.key && (
                <span className="text-[11px] font-semibold text-blue-600">생성 중...</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
