import { toPng, toSvg } from 'html-to-image';
import { jsPDF } from 'jspdf';

function getFlowElement(): HTMLElement {
  const el = document.querySelector('.react-flow') as HTMLElement | null;
  if (!el) {
    throw new Error('캔버스 요소를 찾을 수 없습니다.');
  }
  return el;
}

function triggerDownload(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function exportCanvasAsPng(filename = 'research-data-flow.png'): Promise<void> {
  const el = getFlowElement();
  const dataUrl = await toPng(el, {
    backgroundColor: '#f8fafc',
    pixelRatio: 2,
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
        return false;
      }
      return true;
    },
  });
  triggerDownload(dataUrl, filename);
}

export async function exportCanvasAsSvg(filename = 'research-data-flow.svg'): Promise<void> {
  const el = getFlowElement();
  const dataUrl = await toSvg(el, {
    backgroundColor: '#f8fafc',
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
        return false;
      }
      return true;
    },
  });
  triggerDownload(dataUrl, filename);
}

export async function exportCanvasAsPdf(filename = 'research-data-flow.pdf'): Promise<void> {
  const el = getFlowElement();
  const dataUrl = await toPng(el, {
    backgroundColor: '#f8fafc',
    pixelRatio: 2,
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
        return false;
      }
      return true;
    },
  });
  const rect = el.getBoundingClientRect();
  const orientation = rect.width >= rect.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [rect.width, rect.height],
  });
  pdf.addImage(dataUrl, 'PNG', 0, 0, rect.width, rect.height);
  pdf.save(filename);
}
