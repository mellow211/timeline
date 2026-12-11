import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import type { DataTypeConfig, ResearchTopic } from '@timeline/shared';
import { getProjectRole, hasRole, verifyToken } from '../middleware/auth.js';
import {
  extractDocData,
  hydrateDocFromDb,
  persistDocToDb,
  populateDocFromData,
} from './persistence.js';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

interface Room {
  projectId: string;
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  conns: Map<WebSocket, Set<number>>;
  persistTimer: NodeJS.Timeout | null;
  ready: Promise<void>;
}

const rooms = new Map<string, Room>();

function sendBinary(ws: WebSocket, message: Uint8Array): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(message, (err) => {
      if (err) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    });
  }
}

function broadcast(room: Room, message: Uint8Array, exclude?: WebSocket): void {
  for (const conn of room.conns.keys()) {
    if (conn !== exclude) {
      sendBinary(conn, message);
    }
  }
}

function schedulePersist(room: Room): void {
  if (room.persistTimer) clearTimeout(room.persistTimer);
  room.persistTimer = setTimeout(async () => {
    room.persistTimer = null;
    try {
      await persistDocToDb(room.projectId, room.doc);
    } catch (err) {
      console.error(`[Yjs] Failed to persist room ${room.projectId}:`, err);
    }
  }, 500);
}

export async function getOrCreateRoom(projectId: string): Promise<Room> {
  const existing = rooms.get(projectId);
  if (existing) {
    await existing.ready;
    return existing;
  }

  const doc = new Y.Doc();
  const awareness = new awarenessProtocol.Awareness(doc);
  awareness.setLocalState(null);

  const room: Room = {
    projectId,
    doc,
    awareness,
    conns: new Map(),
    persistTimer: null,
    ready: Promise.resolve(),
  };

  doc.on('update', (update: Uint8Array, origin: unknown) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    const exclude = origin instanceof WebSocket ? origin : undefined;
    broadcast(room, encoding.toUint8Array(encoder), exclude);
    if (origin !== 'server-hydrate') {
      schedulePersist(room);
    }
  });

  awareness.on(
    'update',
    (
      { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
      origin: unknown,
    ) => {
      const changedClients = added.concat(updated).concat(removed);
      if (origin instanceof WebSocket) {
        const controlledIds = room.conns.get(origin);
        if (controlledIds) {
          for (const id of added) controlledIds.add(id);
          for (const id of removed) controlledIds.delete(id);
        }
      }
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients),
      );
      broadcast(room, encoding.toUint8Array(encoder));
    },
  );

  room.ready = hydrateDocFromDb(projectId, doc);
  rooms.set(projectId, room);
  await room.ready;
  return room;
}

export async function getRoomDocState(projectId: string): Promise<Uint8Array> {
  const room = await getOrCreateRoom(projectId);
  return Y.encodeStateAsUpdate(room.doc);
}

export async function getRoomData(projectId: string) {
  const room = await getOrCreateRoom(projectId);
  return extractDocData(room.doc);
}

/**
 * Replaces a project's live Y.Doc with a snapshot's state and broadcasts to all clients.
 */
export async function restoreRoomFromState(projectId: string, state: Uint8Array): Promise<void> {
  const room = await getOrCreateRoom(projectId);
  const tempDoc = new Y.Doc();
  Y.applyUpdate(tempDoc, state);
  const nextData = extractDocData(tempDoc);
  tempDoc.destroy();

  populateDocFromData(room.doc, nextData, true);
  await persistDocToDb(projectId, room.doc);
}

export async function syncDataTypesToRoom(projectId: string, dataTypes: DataTypeConfig[]): Promise<void> {
  const room = await getOrCreateRoom(projectId);
  room.doc.transact(() => {
    const map = room.doc.getMap<Y.Map<unknown>>('dataTypes');
    map.clear();
    for (const dt of dataTypes) {
      const ydt = new Y.Map<unknown>();
      for (const [k, v] of Object.entries(dt)) {
        ydt.set(k, v);
      }
      map.set(dt.key, ydt);
    }
  });
}

export async function syncTopicsToRoom(projectId: string, topics: ResearchTopic[]): Promise<void> {
  const room = await getOrCreateRoom(projectId);
  room.doc.transact(() => {
    const map = room.doc.getMap<Y.Map<unknown>>('topics');
    map.clear();
    for (const topic of topics) {
      const ytopic = new Y.Map<unknown>();
      for (const [k, v] of Object.entries(topic)) {
        ytopic.set(k, v);
      }
      map.set(topic.id, ytopic);
    }
  });
}

export function attachYjsWebSocketServer(server: {
  on: (
    event: 'upgrade',
    listener: (req: IncomingMessage, socket: Duplex, head: Buffer) => void,
  ) => unknown;
}): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (!url.pathname.startsWith('/ws/')) {
      return;
    }

    const projectId = decodeURIComponent(url.pathname.slice('/ws/'.length)).split('/')[0];
    const token = url.searchParams.get('token') || '';
    const payload = verifyToken(token);
    if (!payload || !projectId) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const role = await getProjectRole(projectId, payload.userId);
    if (!role) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    const canEdit = hasRole(role, 'EDITOR');

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, projectId, canEdit);
    });
  });

  wss.on('connection', async (ws: WebSocket, _req: IncomingMessage, projectId: string, canEdit: boolean) => {
    const room = await getOrCreateRoom(projectId);
    room.conns.set(ws, new Set());

    // Send SyncStep1
    const syncEncoder = encoding.createEncoder();
    encoding.writeVarUint(syncEncoder, MESSAGE_SYNC);
    syncProtocol.writeSyncStep1(syncEncoder, room.doc);
    sendBinary(ws, encoding.toUint8Array(syncEncoder));

    // Send existing awareness states
    const awarenessStates = room.awareness.getStates();
    if (awarenessStates.size > 0) {
      const awarenessEncoder = encoding.createEncoder();
      encoding.writeVarUint(awarenessEncoder, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        awarenessEncoder,
        awarenessProtocol.encodeAwarenessUpdate(room.awareness, Array.from(awarenessStates.keys())),
      );
      sendBinary(ws, encoding.toUint8Array(awarenessEncoder));
    }

    ws.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
      try {
        const message = Array.isArray(data)
          ? new Uint8Array(Buffer.concat(data))
          : data instanceof ArrayBuffer
            ? new Uint8Array(data)
            : new Uint8Array(data);

        const decoder = decoding.createDecoder(message);
        const messageType = decoding.readVarUint(decoder);

        if (messageType === MESSAGE_SYNC) {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MESSAGE_SYNC);
          const syncMessageType = decoding.readVarUint(decoder);

          // Reset decoder position for syncProtocol helper
          const fullSyncDecoder = decoding.createDecoder(message);
          decoding.readVarUint(fullSyncDecoder);

          if ((syncMessageType === syncProtocol.messageYjsSyncStep2 || syncMessageType === syncProtocol.messageYjsUpdate) && !canEdit) {
            return;
          }

          syncProtocol.readSyncMessage(fullSyncDecoder, encoder, room.doc, ws);
          if (encoding.length(encoder) > 1) {
            sendBinary(ws, encoding.toUint8Array(encoder));
          }
        } else if (messageType === MESSAGE_AWARENESS) {
          awarenessProtocol.applyAwarenessUpdate(
            room.awareness,
            decoding.readVarUint8Array(decoder),
            ws,
          );
        }
      } catch (err) {
        console.error('[Yjs] Error handling message:', err);
      }
    });

    ws.on('close', () => {
      const controlledIds = room.conns.get(ws);
      room.conns.delete(ws);
      if (controlledIds && controlledIds.size > 0) {
        awarenessProtocol.removeAwarenessStates(
          room.awareness,
          Array.from(controlledIds),
          null,
        );
      }
    });
  });

  return wss;
}
