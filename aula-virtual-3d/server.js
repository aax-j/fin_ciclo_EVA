'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { attachWebSocketServer } = require('./ws-lite');

const ROOT_DIR = path.resolve(__dirname);
const HOST = process.env.HOST || '0.0.0.0';
const REQUESTED_PORT = process.env.PORT !== undefined ? Number(process.env.PORT) : 3000;
const FALLBACK_PORTS = [3000, 3001, 5173, 5500, 8081, 8888, 0];
const PORT_CANDIDATES = [
  REQUESTED_PORT,
  ...FALLBACK_PORTS.filter((p) => p !== REQUESTED_PORT)
];

const MAX_USERS_PER_ROOM = 4;
const ALLOWED_SHIRTS = new Set(['#1d63b8', '#0b3b60', '#059669', '#dc2626', '#d97706', '#7c3aed', '#0891b2', '#334155']);
const ALLOWED_SKINS = new Set(['#f8d5b8', '#f1c27d', '#e0ac69', '#c68642', '#8d5524']);
const ALLOWED_ACCESSORIES = new Set(['none', 'glasses', 'vr', 'headphones', 'cap']);
const ALLOWED_FOCUS = new Set(['overview', 'problem', 'E1', 'E2', 'E3', 'E4', 'E5']);
const FIX_LABELS = {
  fix1: 'Parche SQL + Índice',
  fix2: 'Parche Pool + finally',
  fix3: 'Parche Caché Redis'
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8'
};

let activePort = REQUESTED_PORT;

function getLanIpv4Addresses() {
  const result = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const info of nets[name] || []) {
      if (info && info.family === 'IPv4' && !info.internal && info.address) {
        if (!result.includes(info.address)) {
          result.push(info.address);
        }
      }
    }
  }
  return result;
}

function getLanUrls(port) {
  return getLanIpv4Addresses().map((ip) => `http://${ip}:${port}`);
}

function sanitizeName(raw, fallback) {
  const clean = String(raw || '')
    .replace(/[\r\n\t<>]/g, '')
    .trim()
    .slice(0, 24);
  return clean || fallback || 'Estudiante';
}

function sanitizeText(raw, maxLen) {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeAvatar(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    shirt: ALLOWED_SHIRTS.has(obj.shirt) ? obj.shirt : '#1d63b8',
    skin: ALLOWED_SKINS.has(obj.skin) ? obj.skin : '#f1c27d',
    accessory: ALLOWED_ACCESSORIES.has(obj.accessory) ? obj.accessory : 'none'
  };
}

function clampCoord(val, min, max, def) {
  const n = Number(val);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function safeResolve(urlPath) {
  let cleanPath = urlPath.split('?')[0].split('#')[0];
  try {
    cleanPath = decodeURIComponent(cleanPath);
  } catch {
    return null;
  }
  if (cleanPath === '/' || cleanPath === '') {
    cleanPath = '/index.html';
  }
  const resolved = path.resolve(ROOT_DIR, '.' + cleanPath);
  if (!resolved.startsWith(ROOT_DIR + path.sep) && resolved !== ROOT_DIR) {
    return null;
  }
  return resolved;
}

/* ------------------------------------------------------------------ */
/* Gestor de aulas colaborativas (máximo 4 usuarios por aula)          */
/* ------------------------------------------------------------------ */

const rooms = new Map();
let roomSeq = 1;

function createEmptyAbpState() {
  return {
    unlockedUpTo: 1,
    completed: new Set(),
    hologramState: 'faulty', // faulty | diagnosed | partial | optimized
    readCards: new Set(),
    stationAuthors: {},      // stationId -> { proposedBy, confirmedBy }
    drafts: {
      1: { facts: {}, problemOption: null },
      2: { hypotheses: [] },
      3: { quizOption: null },
      4: { fixes: {} }
    },
    draftAuthors: {},        // key (ej. "1.f1", "1.problem", "2.h1", "3.quiz", "4.fix1") -> { byId, byName, color }
    pendingProposals: {},    // stationId -> { byId, byName, color, ts }
    appliedFixes: {},        // fixId -> { byId, byName, color, ts }
    timeline: [],            // últimos 12 eventos
    chat: []                 // últimos 30 mensajes
  };
}

function createRoom(customName) {
  const id = `aula-${roomSeq}`;
  const name = customName ? sanitizeName(customName, `Aula ${roomSeq}`) : `Aula ${roomSeq}`;
  roomSeq += 1;

  const room = {
    id,
    name,
    createdAt: new Date().toISOString(),
    members: new Map(),
    contributions: new Map(),
    abp: createEmptyAbpState()
  };
  rooms.set(id, room);
  return room;
}

function findAvailableRoom() {
  for (const room of rooms.values()) {
    if (room.members.size < MAX_USERS_PER_ROOM) {
      return room;
    }
  }
  return createRoom();
}

function pushTimeline(room, byName, color, text) {
  room.abp.timeline.push({
    ts: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    byName,
    color,
    text
  });
  if (room.abp.timeline.length > 12) {
    room.abp.timeline.splice(0, room.abp.timeline.length - 12);
  }
}

function ensureContribution(room, peer) {
  let rec = room.contributions.get(peer.id);
  if (!rec) {
    rec = {
      id: peer.id,
      name: peer.name,
      avatar: { ...peer.avatar },
      online: true,
      stationsCompleted: [],
      actions: [], // etiquetas cortas: "Propuesta E1", "Revisión E1", "Parche SQL", ...
      cardsRead: [],
      fixesApplied: [],
      reflection: '',
      susScore: null,
      points: 0
    };
    room.contributions.set(peer.id, rec);
  } else {
    rec.name = peer.name;
    rec.avatar = { ...peer.avatar };
    rec.online = true;
  }
  return rec;
}

function addActionTag(rec, tag) {
  if (!rec.actions.includes(tag)) {
    rec.actions.push(tag);
  }
}

function hasAnyProgress(room) {
  if (room.abp.completed.size > 0 || room.abp.readCards.size > 0 || Object.keys(room.abp.appliedFixes).length > 0) {
    return true;
  }
  for (const rec of room.contributions.values()) {
    if (rec.points > 0 || rec.reflection || rec.susScore !== null) return true;
  }
  return false;
}

function computeHologramState(abp) {
  const fixCount = Object.keys(abp.appliedFixes).length;
  if (fixCount === 3 || abp.completed.has(4)) return 'optimized';
  if (fixCount > 0) return 'partial';
  if (abp.completed.has(2)) return 'diagnosed';
  return 'faulty';
}

function serializeContributions(room) {
  const list = Array.from(room.contributions.values());
  const totalPoints = list.reduce((acc, r) => acc + r.points, 0);
  return list
    .map((rec) => {
      const pct = totalPoints > 0 ? Math.round((rec.points / totalPoints) * 100) : 0;
      return {
        id: rec.id,
        name: rec.name,
        avatar: rec.avatar,
        online: rec.online,
        stationsCompleted: [...rec.stationsCompleted].sort((a, b) => a - b),
        actions: [...rec.actions],
        cardsRead: [...rec.cardsRead].sort(),
        fixesApplied: [...rec.fixesApplied].sort(),
        reflection: rec.reflection,
        susScore: rec.susScore,
        points: rec.points,
        contributionPct: pct
      };
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

function serializeRoom(room) {
  return {
    id: room.id,
    name: room.name,
    maxUsers: MAX_USERS_PER_ROOM,
    userCount: room.members.size,
    isFull: room.members.size >= MAX_USERS_PER_ROOM,
    members: Array.from(room.members.values()).map((m) => ({
      id: m.id,
      name: m.name,
      avatar: m.avatar,
      pos: m.pos,
      rotY: m.rotY,
      focus: m.focus || 'overview'
    })),
    abp: {
      unlockedUpTo: room.abp.unlockedUpTo,
      completed: Array.from(room.abp.completed).sort((a, b) => a - b),
      hologramState: room.abp.hologramState,
      readCards: Array.from(room.abp.readCards).sort(),
      stationAuthors: room.abp.stationAuthors,
      drafts: room.abp.drafts,
      draftAuthors: room.abp.draftAuthors,
      pendingProposals: room.abp.pendingProposals,
      appliedFixes: room.abp.appliedFixes,
      timeline: room.abp.timeline,
      chat: room.abp.chat
    },
    contributions: serializeContributions(room)
  };
}

function getRoomsSummary() {
  return Array.from(rooms.values()).map((r) => ({
    id: r.id,
    name: r.name,
    userCount: r.members.size,
    maxUsers: MAX_USERS_PER_ROOM,
    isFull: r.members.size >= MAX_USERS_PER_ROOM,
    completedCount: r.abp.completed.size,
    memberNames: Array.from(r.members.values()).map((m) => m.name)
  }));
}

function broadcastToRoom(room, payload, excludePeerId = null) {
  const raw = JSON.stringify(payload);
  for (const [peerId, member] of room.members.entries()) {
    if (excludePeerId && peerId === excludePeerId) continue;
    member.client.send(raw);
  }
}

function finalizeStation(room, stationId, authorPeer, reviewerPeer) {
  const wasCompleted = room.abp.completed.has(stationId);
  room.abp.completed.add(stationId);
  delete room.abp.pendingProposals[stationId];

  if (stationId < 5 && room.abp.unlockedUpTo < stationId + 1) {
    room.abp.unlockedUpTo = stationId + 1;
  }
  room.abp.hologramState = computeHologramState(room.abp);

  if (!wasCompleted) {
    room.abp.stationAuthors[stationId] = {
      proposedBy: authorPeer ? authorPeer.name : null,
      confirmedBy: reviewerPeer ? reviewerPeer.name : null
    };
  }

  if (authorPeer) {
    const recA = ensureContribution(room, authorPeer);
    if (!recA.stationsCompleted.includes(stationId)) recA.stationsCompleted.push(stationId);
    if (!wasCompleted) {
      recA.points += reviewerPeer ? 25 : 30;
      addActionTag(recA, reviewerPeer ? `Propuesta E${stationId}` : `Resolvió E${stationId}`);
    }
  }
  if (reviewerPeer && (!authorPeer || reviewerPeer.id !== authorPeer.id)) {
    const recR = ensureContribution(room, reviewerPeer);
    if (!recR.stationsCompleted.includes(stationId)) recR.stationsCompleted.push(stationId);
    if (!wasCompleted) {
      recR.points += 15;
      addActionTag(recR, `Revisión E${stationId}`);
    }
  }

  if (!wasCompleted) {
    const byTxt = reviewerPeer
      ? `${authorPeer ? authorPeer.name : 'Equipo'} + ${reviewerPeer.name}`
      : (authorPeer ? authorPeer.name : 'Equipo');
    pushTimeline(
      room,
      byTxt,
      reviewerPeer ? reviewerPeer.avatar.shirt : (authorPeer ? authorPeer.avatar.shirt : '#1d63b8'),
      `Estación ${stationId} validada y completada.`
    );
  }
}

function removePeerFromCurrentRoom(peer) {
  if (!peer.roomId) return;
  const room = rooms.get(peer.roomId);
  peer.roomId = null;
  if (!room) return;

  room.members.delete(peer.id);
  const rec = room.contributions.get(peer.id);
  if (rec) {
    if (rec.points > 0 || rec.reflection || rec.susScore !== null) {
      rec.online = false;
    } else {
      room.contributions.delete(peer.id);
    }
  }

  // Si quien salió dejó una propuesta pendiente y queda alguien, limpiar para evitar bloqueos
  for (const [sid, prop] of Object.entries(room.abp.pendingProposals)) {
    if (prop && prop.byId === peer.id && room.members.size <= 1) {
      delete room.abp.pendingProposals[sid];
    }
  }

  broadcastToRoom(room, { type: 'peer_left', peerId: peer.id });

  if (room.members.size === 0 && !hasAnyProgress(room)) {
    rooms.delete(room.id);
  } else {
    broadcastToRoom(room, { type: 'room_state', room: serializeRoom(room) });
  }
}

/* ------------------------------------------------------------------ */
/* Servidor HTTP + endpoint /api/rooms                                 */
/* ------------------------------------------------------------------ */

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/rooms' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(JSON.stringify({
      maxUsersPerRoom: MAX_USERS_PER_ROOM,
      lanUrls: getLanUrls(activePort),
      port: activePort,
      rooms: getRoomsSummary()
    }));
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Método no permitido');
    return;
  }

  const filePath = safeResolve(req.url || '/');
  if (!filePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Acceso denegado');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Recurso no encontrado');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Error interno al leer el archivo');
    });
    stream.pipe(res);
  });
});

/* ------------------------------------------------------------------ */
/* Protocolo WebSocket colaborativo                                    */
/* ------------------------------------------------------------------ */

attachWebSocketServer(server, (client) => {
  const peer = {
    client,
    id: crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : crypto.randomBytes(4).toString('hex'),
    name: 'Estudiante',
    avatar: sanitizeAvatar(null),
    pos: { x: 0, y: 0, z: 5.5 },
    rotY: 0,
    focus: 'overview',
    roomId: null,
    joinedAt: new Date().toISOString()
  };

  client.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'join') {
      const requestedRoomId = typeof msg.roomId === 'string' ? msg.roomId.trim() : 'auto';
      let targetRoom = null;

      if (requestedRoomId === 'auto' || requestedRoomId === '') {
        targetRoom = findAvailableRoom();
      } else if (requestedRoomId === 'new') {
        targetRoom = createRoom(msg.roomName);
      } else {
        targetRoom = rooms.get(requestedRoomId);
        if (!targetRoom) {
          client.send({
            type: 'room_error',
            message: 'El aula seleccionada ya no existe. Elige asignación automática o crea una nueva.',
            rooms: getRoomsSummary()
          });
          return;
        }
        if (targetRoom.id !== peer.roomId && targetRoom.members.size >= MAX_USERS_PER_ROOM) {
          client.send({
            type: 'room_full',
            roomId: targetRoom.id,
            roomName: targetRoom.name,
            maxUsers: MAX_USERS_PER_ROOM,
            message: `${targetRoom.name} ya alcanzó el máximo de ${MAX_USERS_PER_ROOM} usuarios.`,
            rooms: getRoomsSummary()
          });
          return;
        }
      }

      if (peer.roomId && peer.roomId !== targetRoom.id) {
        removePeerFromCurrentRoom(peer);
      }

      peer.name = sanitizeName(msg.name, `Estudiante ${peer.id.slice(0, 4)}`);
      peer.avatar = sanitizeAvatar(msg.avatar);
      peer.focus = 'overview';

      const spawnSlots = [
        { x: -1.8, y: 0, z: 5.4 },
        { x: -0.6, y: 0, z: 5.8 },
        { x: 0.6, y: 0, z: 5.8 },
        { x: 1.8, y: 0, z: 5.4 }
      ];
      const slot = spawnSlots[targetRoom.members.size % spawnSlots.length];
      peer.pos = msg.pos
        ? {
            x: clampCoord(msg.pos.x, -7.9, 7.9, slot.x),
            y: clampCoord(msg.pos.y, 0, 0.5, 0),
            z: clampCoord(msg.pos.z, -6.0, 6.2, slot.z)
          }
        : { ...slot };
      peer.rotY = Number.isFinite(Number(msg.rotY)) ? Number(msg.rotY) : 0;
      peer.roomId = targetRoom.id;

      targetRoom.members.set(peer.id, peer);
      ensureContribution(targetRoom, peer);
      pushTimeline(targetRoom, peer.name, peer.avatar.shirt, 'Se unió al aula colaborativa.');

      const serialized = serializeRoom(targetRoom);
      client.send({
        type: 'joined',
        selfId: peer.id,
        room: serialized,
        spawn: peer.pos,
        lanUrls: getLanUrls(activePort)
      });

      broadcastToRoom(
        targetRoom,
        {
          type: 'peer_joined',
          member: {
            id: peer.id,
            name: peer.name,
            avatar: peer.avatar,
            pos: peer.pos,
            rotY: peer.rotY,
            focus: peer.focus
          }
        },
        peer.id
      );
      broadcastToRoom(targetRoom, { type: 'room_state', room: serialized });
      return;
    }

    if (!peer.roomId) return;
    const room = rooms.get(peer.roomId);
    if (!room) return;

    if (msg.type === 'move') {
      peer.pos = {
        x: clampCoord(msg.pos && msg.pos.x, -7.9, 7.9, peer.pos.x),
        y: clampCoord(msg.pos && msg.pos.y, 0, 0.5, 0),
        z: clampCoord(msg.pos && msg.pos.z, -6.0, 6.2, peer.pos.z)
      };
      peer.rotY = Number.isFinite(Number(msg.rotY)) ? Number(msg.rotY) : peer.rotY;
      broadcastToRoom(
        room,
        { type: 'peer_moved', peerId: peer.id, pos: peer.pos, rotY: peer.rotY },
        peer.id
      );
      return;
    }

    if (msg.type === 'station_focus') {
      const f = String(msg.focus || 'overview');
      if (ALLOWED_FOCUS.has(f)) {
        peer.focus = f;
        broadcastToRoom(room, { type: 'room_state', room: serializeRoom(room) });
      }
      return;
    }

    if (msg.type === 'room_chat') {
      const text = sanitizeText(msg.text, 180);
      if (!text) return;
      room.abp.chat.push({
        ts: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }),
        byId: peer.id,
        byName: peer.name,
        color: peer.avatar.shirt,
        text
      });
      if (room.abp.chat.length > 30) {
        room.abp.chat.splice(0, room.abp.chat.length - 30);
      }
      broadcastToRoom(room, {
        type: 'room_state',
        room: serializeRoom(room),
        event: { kind: 'chat', by: peer.name, text }
      });
      return;
    }

    if (msg.type === 'update_avatar') {
      peer.name = sanitizeName(msg.name, peer.name);
      peer.avatar = sanitizeAvatar(msg.avatar);
      ensureContribution(room, peer);
      broadcastToRoom(
        room,
        {
          type: 'peer_updated',
          member: {
            id: peer.id,
            name: peer.name,
            avatar: peer.avatar,
            pos: peer.pos,
            rotY: peer.rotY,
            focus: peer.focus
          }
        },
        peer.id
      );
      broadcastToRoom(room, { type: 'room_state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'abp_draft_update') {
      const stationId = Number(msg.stationId);
      const authorMeta = { byId: peer.id, byName: peer.name, color: peer.avatar.shirt };

      if (stationId === 1) {
        if (msg.field === 'fact' && ['f1', 'f2', 'f3', 'f4'].includes(msg.key)) {
          if (['', 'hecho', 'suposicion'].includes(msg.value)) {
            room.abp.drafts[1].facts[msg.key] = msg.value;
            room.abp.draftAuthors[`1.${msg.key}`] = authorMeta;
          }
        } else if (msg.field === 'problemOption' && ['a', 'b', 'c'].includes(msg.value)) {
          room.abp.drafts[1].problemOption = msg.value;
          room.abp.draftAuthors['1.problem'] = authorMeta;
        }
      } else if (stationId === 2 && msg.field === 'hypothesis' && ['h1', 'h2', 'h3', 'h4', 'h5'].includes(msg.key)) {
        const set = new Set(room.abp.drafts[2].hypotheses);
        if (msg.checked) set.add(msg.key);
        else set.delete(msg.key);
        room.abp.drafts[2].hypotheses = Array.from(set).sort();
        room.abp.draftAuthors[`2.${msg.key}`] = authorMeta;
      } else if (stationId === 3 && msg.field === 'quizOption' && ['q1', 'q2', 'q3'].includes(msg.value)) {
        room.abp.drafts[3].quizOption = msg.value;
        room.abp.draftAuthors['3.quiz'] = authorMeta;
      } else if (stationId === 4 && msg.field === 'fix' && ['fix1', 'fix2', 'fix3'].includes(msg.key) && ['a', 'b'].includes(msg.value)) {
        room.abp.drafts[4].fixes[msg.key] = msg.value;
        room.abp.draftAuthors[`4.${msg.key}`] = authorMeta;
      } else {
        return;
      }

      broadcastToRoom(room, { type: 'room_state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'abp_card_read') {
      const cardId = String(msg.cardId || '').trim();
      if (!['c1', 'c2', 'c3'].includes(cardId)) return;
      room.abp.readCards.add(cardId);
      const rec = ensureContribution(room, peer);
      if (!rec.cardsRead.includes(cardId)) {
        rec.cardsRead.push(cardId);
        rec.points += 10;
        addActionTag(rec, `Ficha ${cardId.slice(1)}`);
        pushTimeline(room, peer.name, peer.avatar.shirt, `Consultó la Ficha técnica ${cardId.slice(1)}.`);
      }
      broadcastToRoom(room, {
        type: 'room_state',
        room: serializeRoom(room),
        event: { kind: 'card_read', cardId, by: peer.name }
      });
      return;
    }

    if (msg.type === 'abp_propose_station') {
      const stationId = Number(msg.stationId);
      if (![1, 2, 3].includes(stationId)) return;
      if (room.abp.completed.has(stationId)) return;

      if (room.members.size <= 1) {
        finalizeStation(room, stationId, peer, null);
        broadcastToRoom(room, {
          type: 'room_state',
          room: serializeRoom(room),
          event: { kind: 'station_complete', stationId, by: peer.name }
        });
        return;
      }

      room.abp.pendingProposals[stationId] = {
        byId: peer.id,
        byName: peer.name,
        color: peer.avatar.shirt,
        ts: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })
      };
      pushTimeline(room, peer.name, peer.avatar.shirt, `Propuso solución en E${stationId} (pendiente de revisión).`);

      broadcastToRoom(room, {
        type: 'room_state',
        room: serializeRoom(room),
        event: { kind: 'proposal_created', stationId, by: peer.name, byId: peer.id }
      });
      return;
    }

    if (msg.type === 'abp_confirm_station') {
      const stationId = Number(msg.stationId);
      if (![1, 2, 3].includes(stationId)) return;
      const proposal = room.abp.pendingProposals[stationId];
      if (!proposal) {
        client.send({
          type: 'collab_notice',
          code: 'no_proposal',
          message: 'No hay ninguna propuesta pendiente para confirmar en esta estación.'
        });
        return;
      }

      if (room.members.size >= 2 && proposal.byId === peer.id) {
        client.send({
          type: 'collab_notice',
          code: 'proposal_self_blocked',
          message: 'Otro compañero del aula debe revisar y confirmar tu propuesta.'
        });
        return;
      }

      const authorMember = room.members.get(proposal.byId) || {
        id: proposal.byId,
        name: proposal.byName,
        avatar: { shirt: proposal.color, skin: '#f1c27d', accessory: 'none' }
      };
      finalizeStation(room, stationId, authorMember, peer);
      broadcastToRoom(room, {
        type: 'room_state',
        room: serializeRoom(room),
        event: {
          kind: 'station_confirmed',
          stationId,
          by: peer.name,
          authorName: authorMember.name
        }
      });
      return;
    }

    if (msg.type === 'abp_apply_fix') {
      const fixId = String(msg.fixId || '');
      if (!['fix1', 'fix2', 'fix3'].includes(fixId)) return;
      if (room.abp.appliedFixes[fixId]) {
        client.send({
          type: 'collab_notice',
          code: 'already_applied',
          message: 'Este parche ya fue aplicado en la arquitectura del aula.'
        });
        return;
      }

      const rec = ensureContribution(room, peer);
      if (room.members.size >= 2 && rec.fixesApplied.length >= 2) {
        client.send({
          type: 'collab_notice',
          code: 'collab_limit',
          message: 'Ya aplicaste 2 parches. Otro compañero debe aplicar el último parche para completar la Estación 4.'
        });
        return;
      }

      room.abp.appliedFixes[fixId] = {
        byId: peer.id,
        byName: peer.name,
        color: peer.avatar.shirt,
        ts: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })
      };
      rec.fixesApplied.push(fixId);
      rec.points += 20;
      addActionTag(rec, FIX_LABELS[fixId]);
      pushTimeline(room, peer.name, peer.avatar.shirt, `Aplicó ${FIX_LABELS[fixId]} en la arquitectura.`);

      const allApplied = ['fix1', 'fix2', 'fix3'].every((k) => Boolean(room.abp.appliedFixes[k]));
      if (allApplied) {
        room.abp.completed.add(4);
        if (room.abp.unlockedUpTo < 5) room.abp.unlockedUpTo = 5;
        if (!rec.stationsCompleted.includes(4)) rec.stationsCompleted.push(4);
        pushTimeline(room, peer.name, peer.avatar.shirt, 'Estación 4 completada: arquitectura óptima (145 ms).');
      } else if (!rec.stationsCompleted.includes(4)) {
        rec.stationsCompleted.push(4);
      }

      room.abp.hologramState = computeHologramState(room.abp);
      broadcastToRoom(room, {
        type: 'room_state',
        room: serializeRoom(room),
        event: {
          kind: allApplied ? 'station_complete' : 'fix_applied',
          stationId: 4,
          fixId,
          fixLabel: FIX_LABELS[fixId],
          by: peer.name
        }
      });
      return;
    }

    if (msg.type === 'abp_station_complete') {
      const stationId = Number(msg.stationId);
      if (!Number.isInteger(stationId) || stationId < 1 || stationId > 5) return;

      const rec = ensureContribution(room, peer);

      if (stationId === 5) {
        const refl = sanitizeText(msg.reflection, 300);
        const sus = Number(msg.susScore);
        const firstPersonal = !rec.stationsCompleted.includes(5);
        room.abp.completed.add(5);
        if (refl) rec.reflection = refl;
        if (Number.isFinite(sus) && sus >= 0 && sus <= 100) {
          rec.susScore = Number(sus.toFixed(1));
        }
        if (firstPersonal) {
          rec.stationsCompleted.push(5);
          rec.points += 25;
          addActionTag(rec, 'Reflexión E5');
          pushTimeline(room, peer.name, peer.avatar.shirt, 'Registró su reflexión final en Estación 5.');
        }
        broadcastToRoom(room, {
          type: 'room_state',
          room: serializeRoom(room),
          event: { kind: 'station_complete', stationId: 5, by: peer.name }
        });
        return;
      }

      if (room.members.size >= 2 && [1, 2, 3].includes(stationId)) {
        // Redirigir a co-validación cuando hay más de 1 usuario
        room.abp.pendingProposals[stationId] = {
          byId: peer.id,
          byName: peer.name,
          color: peer.avatar.shirt,
          ts: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })
        };
        broadcastToRoom(room, {
          type: 'room_state',
          room: serializeRoom(room),
          event: { kind: 'proposal_created', stationId, by: peer.name, byId: peer.id }
        });
        return;
      }

      finalizeStation(room, stationId, peer, null);
      broadcastToRoom(room, {
        type: 'room_state',
        room: serializeRoom(room),
        event: { kind: 'station_complete', stationId, by: peer.name }
      });
      return;
    }

    if (msg.type === 'room_reset') {
      room.abp = createEmptyAbpState();
      pushTimeline(room, peer.name, peer.avatar.shirt, 'Reinició el aula a estado inicial (8 400 ms).');

      for (const [peerId, rec] of Array.from(room.contributions.entries())) {
        if (room.members.has(peerId)) {
          rec.stationsCompleted = [];
          rec.actions = [];
          rec.cardsRead = [];
          rec.fixesApplied = [];
          rec.reflection = '';
          rec.susScore = null;
          rec.points = 0;
        } else {
          room.contributions.delete(peerId);
        }
      }

      broadcastToRoom(room, {
        type: 'room_state',
        room: serializeRoom(room),
        event: { kind: 'room_reset', by: peer.name }
      });
    }
  });

  client.on('close', () => {
    removePeerFromCurrentRoom(peer);
  });
}, { path: '/ws' });

function shutdown() {
  for (const room of rooms.values()) {
    for (const member of room.members.values()) {
      member.client.close(1001, 'Servidor detenido');
    }
  }
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

let candidateIndex = 0;

function listenOnNextPort() {
  if (candidateIndex >= PORT_CANDIDATES.length) {
    console.error('No se encontró ningún puerto local disponible para iniciar el servidor.');
    process.exit(1);
  }
  const port = PORT_CANDIDATES[candidateIndex++];
  server.listen(port, HOST);
}

server.on('error', (err) => {
  if (err && (err.code === 'EACCES' || err.code === 'EADDRINUSE')) {
    const failedPort = PORT_CANDIDATES[candidateIndex - 1];
    const reason = err.code === 'EACCES' ? 'reservado/sin permiso en Windows' : 'en uso por otro proceso';
    console.warn(`Aviso: el puerto ${failedPort} no está disponible (${reason}). Probando siguiente puerto...`);
    listenOnNextPort();
    return;
  }
  console.error('Error al iniciar el servidor HTTP:', err.message || err);
  process.exit(1);
});

server.on('listening', () => {
  const addr = server.address();
  activePort = addr && typeof addr === 'object' ? addr.port : REQUESTED_PORT;
  const localUrl = `http://127.0.0.1:${activePort}`;
  console.log(`Aula Virtual 3D ABP iniciada (máx. ${MAX_USERS_PER_ROOM} usuarios por aula)`);
  console.log(`  Local:   ${localUrl}/?fresh=1`);
  if (HOST === '0.0.0.0' || HOST === '::') {
    const lanUrls = getLanUrls(activePort);
    if (lanUrls.length > 0) {
      lanUrls.forEach((u) => console.log(`  Red LAN: ${u}/?fresh=1`));
    } else {
      console.log('  Red LAN: no se detectaron interfaces IPv4 externas activas.');
    }
  } else {
    console.log(`  Host:    http://${HOST}:${activePort}/?fresh=1`);
  }
});

listenOnNextPort();
