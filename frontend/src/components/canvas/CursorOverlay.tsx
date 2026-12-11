import { useViewport } from '@xyflow/react';
import { MousePointer2 } from 'lucide-react';
import type { AwarenessState } from '@timeline/shared';

interface CursorOverlayProps {
  peers: Array<AwarenessState & { clientId: number }>;
  localClientId: number;
}

export function CursorOverlay({ peers, localClientId }: CursorOverlayProps) {
  const { x, y, zoom } = useViewport();

  return (
    <div
      data-export-ignore="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
    >
      {peers
        .filter((p) => p.clientId !== localClientId && p.cursor)
        .map((peer) => {
          const screenX = peer.cursor!.x * zoom + x;
          const screenY = peer.cursor!.y * zoom + y;
          return (
            <div
              key={peer.clientId}
              className="absolute left-0 top-0 transition-transform duration-75"
              style={{ transform: `translate(${screenX}px, ${screenY}px)` }}
            >
              <MousePointer2
                className="h-4 w-4 -translate-x-0.5 -translate-y-0.5 drop-shadow"
                style={{ color: peer.color, fill: peer.color }}
              />
              <span
                className="ml-2 mt-0.5 inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold text-white shadow"
                style={{ backgroundColor: peer.color }}
              >
                {peer.name}
              </span>
            </div>
          );
        })}
    </div>
  );
}
