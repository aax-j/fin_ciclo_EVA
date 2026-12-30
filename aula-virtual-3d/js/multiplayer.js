(function (global) {
  'use strict';

  const SHIRTS = [
    { value: '#1d63b8', label: 'Azul FIE' },
    { value: '#0b3b60', label: 'Azul ESPOCH' },
    { value: '#059669', label: 'Verde' },
    { value: '#dc2626', label: 'Rojo' },
    { value: '#d97706', label: 'Ámbar' },
    { value: '#7c3aed', label: 'Violeta' },
    { value: '#0891b2', label: 'Cian' },
    { value: '#334155', label: 'Grafito' }
  ];

  const SKINS = [
    { value: '#f8d5b8', label: 'Claro' },
    { value: '#f1c27d', label: 'Trigueño claro' },
    { value: '#e0ac69', label: 'Medio' },
    { value: '#c68642', label: 'Moreno' },
    { value: '#8d5524', label: 'Oscuro' }
  ];

  const ACCESSORIES = [
    { value: 'none', label: 'Ninguno' },
    { value: 'glasses', label: 'Gafas' },
    { value: 'vr', label: 'Visor VR' },
    { value: 'headphones', label: 'Audífonos' },
    { value: 'cap', label: 'Gorra' }
  ];

  let ws = null;
  let selfId = null;
  let roomState = null;
  let lanUrls = [];
  let moveTimer = null;
  let lastPoseKey = '';
  let callbacks = {};
  const peerEntities = new Map();

  function getRemoteContainer() {
    return document.getElementById('remote-avatars');
  }

  function upsertPeerEntity(member, instant) {
    if (!member || member.id === selfId) return;
    const container = getRemoteContainer();
    if (!container) return;

    let ent = peerEntities.get(member.id);
    if (!ent) {
      ent = document.createElement('a-entity');
      ent.id = `peer-${member.id}`;
      ent.setAttribute('remote-avatar', {
        name: member.name || 'Estudiante',
        shirt: (member.avatar && member.avatar.shirt) || '#1d63b8',
        skin: (member.avatar && member.avatar.skin) || '#f1c27d',
        accessory: (member.avatar && member.avatar.accessory) || 'none'
      });
      const px = member.pos ? member.pos.x : 0;
      const py = member.pos ? member.pos.y : 0;
      const pz = member.pos ? member.pos.z : 5.4;
      ent.object3D.position.set(px, py, pz);
      ent.object3D.rotation.y = member.rotY || 0;
      container.appendChild(ent);
      peerEntities.set(member.id, ent);
    } else {
      ent.setAttribute('remote-avatar', {
        name: member.name || 'Estudiante',
        shirt: (member.avatar && member.avatar.shirt) || '#1d63b8',
        skin: (member.avatar && member.avatar.skin) || '#f1c27d',
        accessory: (member.avatar && member.avatar.accessory) || 'none'
      });
      if (member.pos && ent.components && ent.components['remote-avatar']) {
        ent.components['remote-avatar'].setTargetPose(
          member.pos.x,
          member.pos.y || 0,
          member.pos.z,
          member.rotY || 0,
          !!instant
        );
      }
    }
  }

  function removePeerEntity(peerId) {
    const ent = peerEntities.get(peerId);
    if (ent && ent.parentNode) {
      ent.parentNode.removeChild(ent);
    }
    peerEntities.delete(peerId);
  }

  function clearAllPeers() {
    for (const peerId of Array.from(peerEntities.keys())) {
      removePeerEntity(peerId);
    }
  }

  function syncPeersFromRoom(room) {
    if (!room || !Array.isArray(room.members)) return;
    const activeIds = new Set();
    room.members.forEach((m) => {
      if (m.id === selfId) return;
      activeIds.add(m.id);
      upsertPeerEntity(m, !peerEntities.has(m.id));
    });
    for (const peerId of Array.from(peerEntities.keys())) {
      if (!activeIds.has(peerId)) {
        removePeerEntity(peerId);
      }
    }
  }

  function sendJson(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  function startPoseSync() {
    stopPoseSync();
    lastPoseKey = '';
    moveTimer = setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const rig = document.getElementById('student-rig');
      if (!rig || !rig.components || !rig.components['student-rig']) return;
      const pose = rig.components['student-rig'].getPose();
      const key = `${pose.x},${pose.z},${pose.rotY}`;
      if (key !== lastPoseKey) {
        lastPoseKey = key;
        sendJson({ type: 'move', pos: { x: pose.x, y: pose.y, z: pose.z }, rotY: pose.rotY });
      }
    }, 66); // ~15 Hz
  }

  function stopPoseSync() {
    if (moveTimer) {
      clearInterval(moveTimer);
      moveTimer = null;
    }
  }

  async function fetchRooms() {
    const res = await fetch('/api/rooms', { cache: 'no-store' });
    if (!res.ok) throw new Error('No se pudo consultar el listado de aulas.');
    const data = await res.json();
    if (Array.isArray(data.lanUrls)) {
      lanUrls = data.lanUrls;
    }
    return data;
  }

  function getWsUrl() {
    const proto = global.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${global.location.host}/ws`;
  }

  function connect(options, handlers) {
    callbacks = handlers || {};
    disconnect();

    return new Promise((resolve, reject) => {
      let settled = false;
      try {
        ws = new WebSocket(getWsUrl());
      } catch (err) {
        reject(new Error('No se pudo abrir la conexión WebSocket al servidor.'));
        return;
      }

      ws.addEventListener('open', () => {
        sendJson({
          type: 'join',
          name: options.name,
          avatar: options.avatar,
          roomId: options.roomId || 'auto',
          roomName: options.roomName || ''
        });
      });

      ws.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'joined') {
          selfId = msg.selfId;
          roomState = msg.room;
          lanUrls = Array.isArray(msg.lanUrls) ? msg.lanUrls : lanUrls;
          syncPeersFromRoom(roomState);
          startPoseSync();
          if (callbacks.onJoined) callbacks.onJoined(msg);
          if (!settled) {
            settled = true;
            resolve(msg);
          }
          return;
        }

        if (msg.type === 'room_full' || msg.type === 'room_error') {
          if (callbacks.onRoomError) callbacks.onRoomError(msg);
          if (!settled) {
            settled = true;
            const err = new Error(msg.message || 'No fue posible ingresar al aula.');
            err.code = msg.type;
            err.payload = msg;
            reject(err);
          }
          return;
        }

        if (msg.type === 'peer_joined' || msg.type === 'peer_updated') {
          upsertPeerEntity(msg.member, msg.type === 'peer_joined');
          return;
        }

        if (msg.type === 'peer_moved') {
          const ent = peerEntities.get(msg.peerId);
          if (ent && ent.components && ent.components['remote-avatar'] && msg.pos) {
            ent.components['remote-avatar'].setTargetPose(
              msg.pos.x,
              msg.pos.y || 0,
              msg.pos.z,
              msg.rotY || 0,
              false
            );
          }
          return;
        }

        if (msg.type === 'peer_left') {
          removePeerEntity(msg.peerId);
          return;
        }

        if (msg.type === 'room_state') {
          roomState = msg.room;
          syncPeersFromRoom(roomState);
          if (callbacks.onRoomState) callbacks.onRoomState(msg.room, msg.event || null);
          return;
        }

        if (msg.type === 'collab_notice') {
          if (callbacks.onCollabNotice) callbacks.onCollabNotice(msg);
        }
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          reject(new Error('No se pudo conectar al servidor multiusuario WebSocket.'));
        }
      });

      ws.addEventListener('close', () => {
        stopPoseSync();
        clearAllPeers();
        const wasConnected = settled && Boolean(selfId);
        selfId = null;
        if (wasConnected && callbacks.onDisconnected) {
          callbacks.onDisconnected();
        }
      });
    });
  }

  function disconnect() {
    stopPoseSync();
    clearAllPeers();
    selfId = null;
    roomState = null;
    if (ws) {
      const old = ws;
      ws = null;
      try {
        old.close(1000, 'Desconexión voluntaria');
      } catch {
        /* noop */
      }
    }
  }

  function updateAvatar(name, avatar) {
    return sendJson({ type: 'update_avatar', name, avatar });
  }

  function sendCardRead(cardId) {
    return sendJson({ type: 'abp_card_read', cardId });
  }

  function sendStationComplete(payload) {
    return sendJson({ type: 'abp_station_complete', ...payload });
  }

  function sendDraftUpdate(payload) {
    return sendJson({ type: 'abp_draft_update', ...payload });
  }

  function sendProposeStation(stationId) {
    return sendJson({ type: 'abp_propose_station', stationId });
  }

  function sendConfirmStation(stationId) {
    return sendJson({ type: 'abp_confirm_station', stationId });
  }

  function sendApplyFix(fixId) {
    return sendJson({ type: 'abp_apply_fix', fixId });
  }

  function sendFocus(focus) {
    return sendJson({ type: 'station_focus', focus });
  }

  function sendChat(text) {
    return sendJson({ type: 'room_chat', text });
  }

  function sendRoomReset() {
    return sendJson({ type: 'room_reset' });
  }

  function isConnected() {
    return Boolean(ws && ws.readyState === WebSocket.OPEN && selfId);
  }

  /* ------------------------------------------------------------------ */
  /* Vista previa 2D del avatar personalizado en canvas                  */
  /* ------------------------------------------------------------------ */
  function renderAvatarPreview(canvas, name, avatar) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const shirt = (avatar && avatar.shirt) || '#1d63b8';
    const skin = (avatar && avatar.skin) || '#f1c27d';
    const acc = (avatar && avatar.accessory) || 'none';

    ctx.clearRect(0, 0, w, h);

    // Fondo degradado tipo estudio
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#dbeafe');
    bg.addColorStop(1, '#f1f5f9');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;

    // Sombra suelo
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, h - 24, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Piernas
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 20, h - 66, 16, 40);
    ctx.fillRect(cx + 4, h - 66, 16, 40);

    // Brazos
    ctx.fillStyle = shirt;
    ctx.fillRect(cx - 38, h - 106, 14, 38);
    ctx.fillRect(cx + 24, h - 106, 14, 38);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(cx - 31, h - 64, 6, 0, Math.PI * 2);
    ctx.arc(cx + 31, h - 64, 6, 0, Math.PI * 2);
    ctx.fill();

    // Torso
    ctx.fillStyle = shirt;
    ctx.fillRect(cx - 24, h - 108, 48, 44);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(cx + 6, h - 98, 12, 6);

    // Cuello
    ctx.fillStyle = skin;
    ctx.fillRect(cx - 7, h - 118, 14, 12);

    // Cabeza
    const hy = h - 152;
    ctx.fillStyle = skin;
    ctx.fillRect(cx - 21, hy, 42, 36);

    // Cabello
    ctx.fillStyle = '#2b1e16';
    ctx.fillRect(cx - 22, hy - 4, 44, 11);

    // Ojos y boca
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 11, hy + 14, 6, 6);
    ctx.fillRect(cx + 5, hy + 14, 6, 6);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(cx - 7, hy + 26, 14, 3);

    // Accesorio
    if (acc === 'glasses') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.fillRect(cx - 15, hy + 12, 13, 10);
      ctx.strokeRect(cx - 15, hy + 12, 13, 10);
      ctx.fillRect(cx + 2, hy + 12, 13, 10);
      ctx.strokeRect(cx + 2, hy + 12, 13, 10);
      ctx.beginPath();
      ctx.moveTo(cx - 2, hy + 16);
      ctx.lineTo(cx + 2, hy + 16);
      ctx.stroke();
    } else if (acc === 'vr') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 23, hy + 10, 46, 15);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(cx - 19, hy + 13, 38, 9);
    } else if (acc === 'headphones') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, hy + 12, 24, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = shirt;
      ctx.fillRect(cx - 27, hy + 10, 7, 15);
      ctx.fillRect(cx + 20, hy + 10, 7, 15);
    } else if (acc === 'cap') {
      ctx.fillStyle = shirt;
      ctx.fillRect(cx - 23, hy - 8, 46, 13);
      ctx.fillRect(cx - 20, hy + 2, 46, 5);
    }

    // Etiqueta con el nombre
    const label = String(name || 'Estudiante').trim().slice(0, 18) || 'Estudiante';
    ctx.fillStyle = 'rgba(11, 25, 44, 0.9)';
    ctx.fillRect(10, 8, w - 20, 26);
    ctx.fillStyle = shirt;
    ctx.fillRect(10, 8, 6, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2 + 2, 21);
  }

  global.ABPMultiplayer = {
    SHIRTS,
    SKINS,
    ACCESSORIES,
    fetchRooms,
    connect,
    disconnect,
    updateAvatar,
    sendCardRead,
    sendStationComplete,
    sendDraftUpdate,
    sendProposeStation,
    sendConfirmStation,
    sendApplyFix,
    sendFocus,
    sendChat,
    sendRoomReset,
    isConnected,
    getSelfId: () => selfId,
    getRoomState: () => roomState,
    getLanUrls: () => lanUrls,
    renderAvatarPreview
  };
})(window);
