import { useCallback, useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import type {
  AwarenessState,
  DataTypeConfig,
  FlowEdgeData,
  FlowNodeData,
  ResearchTopic,
  UserSummary,
} from '@timeline/shared';
import { getToken, getWsBase } from '../api/client';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

function readMapValues<T>(doc: Y.Doc, name: string): T[] {
  const ymap = doc.getMap<Y.Map<unknown>>(name);
  const result: T[] = [];
  ymap.forEach((value) => {
    const obj = value instanceof Y.Map ? value.toJSON() : value;
    if (obj && typeof obj === 'object') {
      result.push(obj as T);
    }
  });
  return result;
}

export function useYjsCanvas(projectId: string, user: UserSummary | null) {
  const docRef = useRef<Y.Doc | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const awarenessRef = useRef<awarenessProtocol.Awareness | null>(null);
  const undoManagerRef = useRef<Y.UndoManager | null>(null);

  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [nodes, setNodes] = useState<FlowNodeData[]>([]);
  const [edges, setEdges] = useState<FlowEdgeData[]>([]);
  const [topics, setTopics] = useState<ResearchTopic[]>([]);
  const [dataTypes, setDataTypes] = useState<DataTypeConfig[]>([]);
  const [peers, setPeers] = useState<Array<AwarenessState & { clientId: number }>>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncFromDoc = useCallback((doc: Y.Doc) => {
    setNodes(readMapValues<FlowNodeData>(doc, 'nodes'));
    setEdges(readMapValues<FlowEdgeData>(doc, 'edges'));
    setTopics(
      readMapValues<ResearchTopic>(doc, 'topics').sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    );
    setDataTypes(
      readMapValues<DataTypeConfig>(doc, 'dataTypes').sort(
        (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
      ),
    );
  }, []);

  useEffect(() => {
    if (!projectId || !user) return;

    const doc = new Y.Doc();
    const awareness = new awarenessProtocol.Awareness(doc);
    const undoManager = new Y.UndoManager([doc.getMap('nodes'), doc.getMap('edges')], {
      trackedOrigins: new Set(['local']),
      captureTimeout: 400,
    });
    const updateUndoState = () => {
      setCanUndo(undoManager.undoStack.length > 0);
      setCanRedo(undoManager.redoStack.length > 0);
    };
    undoManager.on('stack-item-added', updateUndoState);
    undoManager.on('stack-item-popped', updateUndoState);
    undoManager.on('stack-cleared', updateUndoState);

    docRef.current = doc;
    awarenessRef.current = awareness;
    undoManagerRef.current = undoManager;
    updateUndoState();

    awareness.setLocalState({
      userId: user.id,
      name: user.name,
      color: user.avatarColor,
      cursor: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
    } satisfies AwarenessState);

    let destroyed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const sendBinary = (ws: WebSocket | null, payload: Uint8Array) => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    };

    const handleDocUpdate = (update: Uint8Array, origin: unknown) => {
      syncFromDoc(doc);
      if (origin !== 'remote') {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MESSAGE_SYNC);
        syncProtocol.writeUpdate(encoder, update);
        sendBinary(wsRef.current, encoding.toUint8Array(encoder));
      }
    };

    const handleAwarenessUpdate = (
      { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
      origin: unknown,
    ) => {
      if (origin === 'local') {
        const changed = added.concat(updated).concat(removed);
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(awareness, changed),
        );
        sendBinary(wsRef.current, encoding.toUint8Array(encoder));
        return;
      }

      const nextPeers: Array<AwarenessState & { clientId: number }> = [];
      awareness.getStates().forEach((state, clientId) => {
        if (state && (state as AwarenessState).userId) {
          nextPeers.push({ ...(state as AwarenessState), clientId });
        }
      });
      setPeers(nextPeers);
    };

    doc.on('update', handleDocUpdate);
    awareness.on('update', handleAwarenessUpdate);

    const connect = () => {
      if (destroyed) return;
      setStatus('connecting');
      const token = getToken() || '';
      const wsUrl = `${getWsBase()}/ws/${encodeURIComponent(projectId)}?token=${encodeURIComponent(token)}`;
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      ws.onopen = () => {
        if (destroyed) return;
        setStatus('connected');

        const syncEncoder = encoding.createEncoder();
        encoding.writeVarUint(syncEncoder, MESSAGE_SYNC);
        syncProtocol.writeSyncStep1(syncEncoder, doc);
        sendBinary(ws, encoding.toUint8Array(syncEncoder));

        const awEncoder = encoding.createEncoder();
        encoding.writeVarUint(awEncoder, MESSAGE_AWARENESS);
        encoding.writeVarUint8Array(
          awEncoder,
          awarenessProtocol.encodeAwarenessUpdate(awareness, [doc.clientID]),
        );
        sendBinary(ws, encoding.toUint8Array(awEncoder));
      };

      ws.onmessage = (event) => {
        const data = new Uint8Array(event.data as ArrayBuffer);
        const decoder = decoding.createDecoder(data);
        const messageType = decoding.readVarUint(decoder);

        if (messageType === MESSAGE_SYNC) {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MESSAGE_SYNC);
          syncProtocol.readSyncMessage(decoder, encoder, doc, 'remote');
          if (encoding.length(encoder) > 1) {
            sendBinary(ws, encoding.toUint8Array(encoder));
          }
        } else if (messageType === MESSAGE_AWARENESS) {
          awarenessProtocol.applyAwarenessUpdate(
            awareness,
            decoding.readVarUint8Array(decoder),
            'remote',
          );
        }
      };

      ws.onclose = () => {
        if (destroyed) return;
        setStatus('disconnected');
        wsRef.current = null;
        reconnectTimer = setTimeout(connect, 1500);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      destroyed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      doc.off('update', handleDocUpdate);
      awareness.off('update', handleAwarenessUpdate);
      undoManager.destroy();
      awareness.destroy();
      doc.destroy();
      wsRef.current?.close();
      wsRef.current = null;
      docRef.current = null;
      awarenessRef.current = null;
      undoManagerRef.current = null;
    };
  }, [projectId, user, syncFromDoc]);

  const upsertNode = useCallback((node: FlowNodeData) => {
    const doc = docRef.current;
    if (!doc) return;
    doc.transact(() => {
      const nodesMap = doc.getMap<Y.Map<unknown>>('nodes');
      let ynode = nodesMap.get(node.id);
      if (!(ynode instanceof Y.Map)) {
        ynode = new Y.Map<unknown>();
        nodesMap.set(node.id, ynode);
      }
      for (const [k, v] of Object.entries(node)) {
        ynode.set(k, v);
      }
    }, 'local');
  }, []);

  const updateNodeFields = useCallback((nodeId: string, patch: Partial<FlowNodeData>) => {
    const doc = docRef.current;
    if (!doc) return;
    doc.transact(() => {
      const nodesMap = doc.getMap<Y.Map<unknown>>('nodes');
      const ynode = nodesMap.get(nodeId);
      if (!(ynode instanceof Y.Map)) return;
      for (const [k, v] of Object.entries(patch)) {
        ynode.set(k, v);
      }
    }, 'local');
  }, []);

  const batchUpdateNodePositions = useCallback(
    (updates: Array<{ id: string; posX: number; posY: number; width?: number; height?: number }>) => {
      const doc = docRef.current;
      if (!doc || updates.length === 0) return;
      doc.transact(() => {
        const nodesMap = doc.getMap<Y.Map<unknown>>('nodes');
        for (const u of updates) {
          const ynode = nodesMap.get(u.id);
          if (!(ynode instanceof Y.Map)) continue;
          ynode.set('posX', Math.round(u.posX));
          ynode.set('posY', Math.round(u.posY));
          if (u.width !== undefined) ynode.set('width', Math.round(u.width));
          if (u.height !== undefined) ynode.set('height', Math.round(u.height));
        }
      }, 'local');
    },
    [],
  );

  const deleteNode = useCallback((nodeId: string) => {
    const doc = docRef.current;
    if (!doc) return;
    doc.transact(() => {
      doc.getMap('nodes').delete(nodeId);
      const edgesMap = doc.getMap<Y.Map<unknown>>('edges');
      const toRemove: string[] = [];
      edgesMap.forEach((yedge, id) => {
        if (yedge.get('sourceId') === nodeId || yedge.get('targetId') === nodeId) {
          toRemove.push(id);
        }
      });
      for (const id of toRemove) edgesMap.delete(id);
    }, 'local');
  }, []);

  const upsertEdge = useCallback((edge: FlowEdgeData) => {
    const doc = docRef.current;
    if (!doc) return;
    doc.transact(() => {
      const edgesMap = doc.getMap<Y.Map<unknown>>('edges');
      let yedge = edgesMap.get(edge.id);
      if (!(yedge instanceof Y.Map)) {
        yedge = new Y.Map<unknown>();
        edgesMap.set(edge.id, yedge);
      }
      for (const [k, v] of Object.entries(edge)) {
        yedge.set(k, v);
      }
    }, 'local');
  }, []);

  const updateEdgeFields = useCallback((edgeId: string, patch: Partial<FlowEdgeData>) => {
    const doc = docRef.current;
    if (!doc) return;
    doc.transact(() => {
      const yedge = doc.getMap<Y.Map<unknown>>('edges').get(edgeId);
      if (!(yedge instanceof Y.Map)) return;
      for (const [k, v] of Object.entries(patch)) {
        yedge.set(k, v);
      }
    }, 'local');
  }, []);

  const deleteEdge = useCallback((edgeId: string) => {
    const doc = docRef.current;
    if (!doc) return;
    doc.transact(() => {
      doc.getMap('edges').delete(edgeId);
    }, 'local');
  }, []);

  const cursorThrottleRef = useRef<number>(0);

  const setCursor = useCallback((cursor: { x: number; y: number } | null) => {
    const now = Date.now();
    if (cursor !== null && now - cursorThrottleRef.current < 60) {
      return;
    }
    cursorThrottleRef.current = now;
    const awareness = awarenessRef.current;
    if (!awareness) return;
    const prev = (awareness.getLocalState() || {}) as Partial<AwarenessState>;
    awareness.setLocalState({ ...prev, cursor });
  }, []);

  const setSelectionAwareness = useCallback((selectedNodeIds: string[], selectedEdgeIds: string[]) => {
    const awareness = awarenessRef.current;
    if (!awareness) return;
    const prev = (awareness.getLocalState() || {}) as Partial<AwarenessState>;
    awareness.setLocalState({ ...prev, selectedNodeIds, selectedEdgeIds });
  }, []);

  const undo = useCallback(() => {
    undoManagerRef.current?.undo();
  }, []);

  const redo = useCallback(() => {
    undoManagerRef.current?.redo();
  }, []);

  return {
    status,
    nodes,
    edges,
    topics,
    dataTypes,
    peers,
    localClientId: docRef.current?.clientID ?? -1,
    canUndo,
    canRedo,
    undo,
    redo,
    upsertNode,
    updateNodeFields,
    batchUpdateNodePositions,
    deleteNode,
    upsertEdge,
    updateEdgeFields,
    deleteEdge,
    setCursor,
    setSelectionAwareness,
  };
}
