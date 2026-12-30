(function () {
  'use strict';

  const { ABP_CASE, PROBLEM_OVERVIEW, computeLiveSystemMetrics, STATIONS, CAMERA_PRESETS } = window.ABP_DATA;
  const MP = window.ABPMultiplayer;

  const STORAGE_KEY = 'abp_aula3d_state_v1';
  const PROFILE_KEY = 'abp_aula3d_profile_v1';

  const state = {
    started: false,
    mode: 'single', // single | multi
    selectedRoomId: 'auto',
    profile: {
      name: '',
      avatar: {
        shirt: '#1d63b8',
        skin: '#f1c27d',
        accessory: 'glasses'
      }
    },
    avatarDraft: null,
    roomState: null,
    currentStationId: null,
    problemModalOpen: false,
    unlockedUpTo: 1,
    completed: new Set(),
    hologramState: 'faulty', // faulty | diagnosed | partial | optimized
    readCards: new Set(),
    appliedFixes: {},        // fixId -> { byName, color, ts }
    pendingProposals: {},    // stationId -> { byId, byName, color, ts }
    draftAuthors: {},        // key -> { byId, byName, color }
    timeline: [],            // [{ ts, byName, color, text }]
    chat: [],                // [{ ts, byId, byName, color, text }]
    draft: {
      facts: {},
      problemOption: null,
      hypotheses: new Set(),
      quizOption: null,
      fixes: {},
      reflection: '',
      sus: {}
    },
    susScore: null,
    finalScore: 0,
    startedAt: null,
    finishedAt: null,
    nearestStationId: null
  };

  let toastTimer = null;
  const el = {};

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function accessoryLabel(key) {
    const found = MP && MP.ACCESSORIES ? MP.ACCESSORIES.find((a) => a.value === key) : null;
    return found ? found.label : 'Ninguno';
  }

  function isCollabActive() {
    return state.mode === 'multi' && state.roomState && state.roomState.userCount >= 2;
  }

  function getMyDisplayName() {
    return String(state.profile.name || '').trim() || 'Estudiante';
  }

  function addLocalTimeline(text) {
    state.timeline.push({
      ts: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      byName: getMyDisplayName(),
      color: state.profile.avatar.shirt || '#1d63b8',
      text
    });
    if (state.timeline.length > 12) {
      state.timeline.splice(0, state.timeline.length - 12);
    }
  }

  function authorBadgeHtml(key) {
    if (state.mode !== 'multi') return '';
    const meta = state.draftAuthors && state.draftAuthors[key];
    if (!meta || !meta.byName) return '';
    return `<span class="draft-author-badge" style="background:${escapeHtml(meta.color || '#1d63b8')}">${escapeHtml(meta.byName)}</span>`;
  }

  function cacheElements() {
    el.welcome = document.getElementById('welcome-overlay');
    el.welcomeError = document.getElementById('welcome-error');
    el.modeSingle = document.getElementById('mode-btn-single');
    el.modeMulti = document.getElementById('mode-btn-multi');
    el.singleInfoPanel = document.getElementById('single-info-panel');
    el.roomsPanel = document.getElementById('rooms-panel');
    el.roomsList = document.getElementById('rooms-list');
    el.roomsLanHint = document.getElementById('rooms-lan-hint');
    el.btnRoomsRefresh = document.getElementById('btn-rooms-refresh');
    el.btnRoomNew = document.getElementById('btn-room-new');

    el.avatarPreview = document.getElementById('avatar-preview');
    el.playerNameInput = document.getElementById('player-name-input');
    el.shirtSwatches = document.getElementById('shirt-swatches');
    el.skinSwatches = document.getElementById('skin-swatches');
    el.accessoryPills = document.getElementById('accessory-pills');

    el.avatarModalBackdrop = document.getElementById('avatar-modal-backdrop');
    el.avatarModalClose = document.getElementById('avatar-modal-close');
    el.btnAvatar = document.getElementById('btn-avatar');
    el.btnAvatarCancel = document.getElementById('btn-avatar-cancel');
    el.btnAvatarSave = document.getElementById('btn-avatar-save');
    el.modalAvatarPreview = document.getElementById('modal-avatar-preview');
    el.modalPlayerName = document.getElementById('modal-player-name');
    el.modalShirtSwatches = document.getElementById('modal-shirt-swatches');
    el.modalSkinSwatches = document.getElementById('modal-skin-swatches');
    el.modalAccessoryPills = document.getElementById('modal-accessory-pills');

    el.btnProblem = document.getElementById('btn-problem');
    el.problemModalBackdrop = document.getElementById('problem-modal-backdrop');
    el.problemModalBody = document.getElementById('problem-modal-body');
    el.problemModalClose = document.getElementById('problem-modal-close');
    el.btnProblemCloseAlt = document.getElementById('btn-problem-close-alt');

    el.proposalBanner = document.getElementById('proposal-banner');
    el.proposalBannerText = document.getElementById('proposal-banner-text');
    el.btnProposalReview = document.getElementById('btn-proposal-review');

    el.roomPill = document.getElementById('room-pill');
    el.teamPanel = document.getElementById('team-panel');
    el.teamRoomTitle = document.getElementById('team-room-title');
    el.teamRoomCap = document.getElementById('team-room-cap');
    el.teamLanBox = document.getElementById('team-lan-box');
    el.teamLanUrl = document.getElementById('team-lan-url');
    el.btnCopyLan = document.getElementById('btn-copy-lan');
    el.teamMemberList = document.getElementById('team-member-list');
    el.teamChatLog = document.getElementById('team-chat-log');
    el.teamChatForm = document.getElementById('team-chat-form');
    el.teamChatInput = document.getElementById('team-chat-input');
    el.btnTeamClose = document.getElementById('btn-team-close');

    el.btnStart = document.getElementById('btn-start');
    el.btnReset = document.getElementById('btn-reset');
    el.btnTelemetry = document.getElementById('btn-telemetry');
    el.btnVR = document.getElementById('btn-vr');
    el.telemetryPanel = document.getElementById('telemetry-panel');
    el.progressFill = document.getElementById('progress-fill');
    el.progressLabel = document.getElementById('progress-label');
    el.holoPill = document.getElementById('holo-pill');
    el.dock = document.getElementById('hud-dock');
    el.modalBackdrop = document.getElementById('modal-backdrop');
    el.modalSubtitle = document.getElementById('modal-subtitle');
    el.modalTitle = document.getElementById('modal-title');
    el.modalBody = document.getElementById('modal-body');
    el.modalFooter = document.getElementById('modal-footer');
    el.modalClose = document.getElementById('modal-close');
    el.toast = document.getElementById('toast');
    el.proximity = document.getElementById('proximity-prompt');
    el.scene = document.getElementById('abp-scene');
    el.rig = document.getElementById('student-rig');
    el.hologram = document.getElementById('arch-hologram');
    el.masterBoard = document.getElementById('problem-master-board');
  }

  function showToast(msg, type) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.className = 'toast' + (type ? ' ' + type : '');
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 3600);
  }

  function showWelcomeError(msg) {
    if (!el.welcomeError) return;
    if (!msg) {
      el.welcomeError.classList.add('hidden');
      el.welcomeError.textContent = '';
      return;
    }
    el.welcomeError.textContent = msg;
    el.welcomeError.classList.remove('hidden');
  }

  function saveProfile() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile));
    } catch {
      /* almacenamiento opcional */
    }
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        state.profile.name = String(saved.name || '').slice(0, 24);
        if (saved.avatar && typeof saved.avatar === 'object') {
          state.profile.avatar = {
            shirt: saved.avatar.shirt || '#1d63b8',
            skin: saved.avatar.skin || '#f1c27d',
            accessory: saved.avatar.accessory || 'glasses'
          };
        }
      }
    } catch {
      /* ignorar */
    }
  }

  function saveState() {
    if (state.mode === 'multi') return;
    try {
      const payload = {
        unlockedUpTo: state.unlockedUpTo,
        completed: Array.from(state.completed),
        hologramState: state.hologramState,
        readCards: Array.from(state.readCards),
        appliedFixes: state.appliedFixes,
        susScore: state.susScore,
        finalScore: state.finalScore,
        reflection: state.draft.reflection
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* almacenamiento opcional */
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved.unlockedUpTo === 'number') {
        state.unlockedUpTo = Math.max(1, Math.min(5, saved.unlockedUpTo));
        state.completed = new Set(Array.isArray(saved.completed) ? saved.completed : []);
        state.hologramState = saved.hologramState || 'faulty';
        state.readCards = new Set(Array.isArray(saved.readCards) ? saved.readCards : []);
        state.appliedFixes = saved.appliedFixes && typeof saved.appliedFixes === 'object' ? saved.appliedFixes : {};
        state.susScore = saved.susScore ?? null;
        state.finalScore = saved.finalScore || 0;
        state.draft.reflection = saved.reflection || '';
      }
    } catch {
      /* ignorar estado corrupto */
    }
  }

  function emitFocus(focus) {
    if (state.mode === 'multi' && MP && MP.isConnected()) {
      MP.sendFocus(focus);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Personalizadores de avatar                                          */
  /* ------------------------------------------------------------------ */
  function buildCustomizerControls(targets, getProfile, onChange) {
    const { shirtContainer, skinContainer, accContainer, nameInput, previewCanvas } = targets;

    function refresh() {
      const prof = getProfile();
      if (nameInput && nameInput.value !== prof.name) {
        nameInput.value = prof.name;
      }
      shirtContainer.querySelectorAll('.swatch-btn').forEach((b) => {
        b.classList.toggle('selected', b.dataset.value === prof.avatar.shirt);
      });
      skinContainer.querySelectorAll('.swatch-btn').forEach((b) => {
        b.classList.toggle('selected', b.dataset.value === prof.avatar.skin);
      });
      accContainer.querySelectorAll('.acc-pill').forEach((b) => {
        b.classList.toggle('selected', b.dataset.value === prof.avatar.accessory);
      });
      if (MP && previewCanvas) {
        MP.renderAvatarPreview(previewCanvas, prof.name || 'Estudiante', prof.avatar);
      }
    }

    shirtContainer.innerHTML = '';
    MP.SHIRTS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.dataset.value = opt.value;
      btn.title = opt.label;
      btn.style.background = opt.value;
      btn.onclick = () => {
        getProfile().avatar.shirt = opt.value;
        refresh();
        if (onChange) onChange();
      };
      shirtContainer.appendChild(btn);
    });

    skinContainer.innerHTML = '';
    MP.SKINS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.dataset.value = opt.value;
      btn.title = opt.label;
      btn.style.background = opt.value;
      btn.onclick = () => {
        getProfile().avatar.skin = opt.value;
        refresh();
        if (onChange) onChange();
      };
      skinContainer.appendChild(btn);
    });

    accContainer.innerHTML = '';
    MP.ACCESSORIES.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'acc-pill';
      btn.dataset.value = opt.value;
      btn.textContent = opt.label;
      btn.onclick = () => {
        getProfile().avatar.accessory = opt.value;
        refresh();
        if (onChange) onChange();
      };
      accContainer.appendChild(btn);
    });

    if (nameInput) {
      nameInput.addEventListener('input', (e) => {
        getProfile().name = e.target.value.slice(0, 24);
        if (MP && previewCanvas) {
          MP.renderAvatarPreview(previewCanvas, getProfile().name || 'Estudiante', getProfile().avatar);
        }
        if (onChange) onChange();
      });
    }

    return { refresh };
  }

  let welcomeCustomizer = null;
  let modalCustomizer = null;

  function openAvatarModal() {
    state.avatarDraft = {
      name: state.profile.name,
      avatar: { ...state.profile.avatar }
    };
    if (modalCustomizer) modalCustomizer.refresh();
    el.avatarModalBackdrop.classList.remove('hidden');
  }

  function closeAvatarModal() {
    if (el.avatarModalBackdrop) el.avatarModalBackdrop.classList.add('hidden');
    state.avatarDraft = null;
  }

  function updateProfile(nextName, nextAvatar) {
    const cleanName = String(nextName || '').trim().slice(0, 24) || 'Estudiante';
    state.profile.name = cleanName;
    if (nextAvatar && typeof nextAvatar === 'object') {
      state.profile.avatar = {
        shirt: nextAvatar.shirt || state.profile.avatar.shirt,
        skin: nextAvatar.skin || state.profile.avatar.skin,
        accessory: nextAvatar.accessory || state.profile.avatar.accessory
      };
    }
    saveProfile();
    if (welcomeCustomizer) welcomeCustomizer.refresh();
    if (state.mode === 'multi' && MP && MP.isConnected()) {
      MP.updateAvatar(state.profile.name, state.profile.avatar);
    }
    updateTeamUI();
  }

  /* ------------------------------------------------------------------ */
  /* Selector de modo y gestión de aulas (máx. 4)                        */
  /* ------------------------------------------------------------------ */
  function setMode(mode) {
    state.mode = mode === 'multi' ? 'multi' : 'single';
    const isMulti = state.mode === 'multi';
    if (el.modeSingle) {
      el.modeSingle.classList.toggle('active', !isMulti);
      el.modeSingle.setAttribute('aria-selected', String(!isMulti));
    }
    if (el.modeMulti) {
      el.modeMulti.classList.toggle('active', isMulti);
      el.modeMulti.setAttribute('aria-selected', String(isMulti));
    }
    if (el.singleInfoPanel) el.singleInfoPanel.classList.toggle('hidden', isMulti);
    if (el.roomsPanel) el.roomsPanel.classList.toggle('hidden', !isMulti);
    if (el.btnStart) {
      el.btnStart.textContent = isMulti ? 'Entrar al Aula Multiusuario' : 'Ingresar al Aula 3D';
    }
    showWelcomeError('');
    if (isMulti) {
      refreshRoomsList();
    }
  }

  function renderRoomsList(data) {
    if (!el.roomsList) return;
    const rooms = (data && data.rooms) || [];
    const maxUsers = (data && data.maxUsersPerRoom) || 4;
    let html = `
      <button type="button" class="room-option ${state.selectedRoomId === 'auto' ? 'selected' : ''}" data-room-choice="auto">
        <div>
          <strong>Asignación automática</strong>
          <small>Entra a la primera aula con cupo o crea una nueva</small>
        </div>
        <span class="room-cap-badge">Auto</span>
      </button>`;

    if (state.selectedRoomId === 'new') {
      html += `
        <button type="button" class="room-option selected" data-room-choice="new">
          <div>
            <strong>Crear nueva aula</strong>
            <small>Se abrirá una sala vacía (0/${maxUsers})</small>
          </div>
          <span class="room-cap-badge">Nueva</span>
        </button>`;
    }

    rooms.forEach((r) => {
      const names = r.memberNames && r.memberNames.length ? r.memberNames.join(', ') : 'Sin usuarios activos';
      const isSelected = state.selectedRoomId === r.id;
      html += `
        <button type="button" class="room-option ${isSelected ? 'selected' : ''}" data-room-choice="${escapeHtml(r.id)}" ${r.isFull ? 'disabled' : ''}>
          <div>
            <strong>${escapeHtml(r.name)} (${r.completedCount}/5 est.)</strong>
            <small>${escapeHtml(names)}</small>
          </div>
          <span class="room-cap-badge ${r.isFull ? 'full' : ''}">${r.isFull ? 'LLENA ' : ''}${r.userCount}/${r.maxUsers}</span>
        </button>`;
    });

    el.roomsList.innerHTML = html;
    el.roomsList.querySelectorAll('button[data-room-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedRoomId = btn.dataset.roomChoice;
        renderRoomsList(data);
      });
    });

    if (el.roomsLanHint) {
      const urls = (data && data.lanUrls) || [];
      if (urls.length > 0) {
        el.roomsLanHint.innerHTML = `Otros equipos en tu Wi-Fi/LAN pueden entrar por <strong>${escapeHtml(urls[urls.length - 1])}</strong>`;
      } else {
        el.roomsLanHint.textContent = 'Para compartir en red LAN, inicia server.js y usa la IP que imprime la consola.';
      }
    }
  }

  async function refreshRoomsList() {
    if (!MP || !el.roomsList) return;
    try {
      const data = await MP.fetchRooms();
      if (
        state.selectedRoomId !== 'auto' &&
        state.selectedRoomId !== 'new' &&
        !data.rooms.some((r) => r.id === state.selectedRoomId && !r.isFull)
      ) {
        state.selectedRoomId = 'auto';
      }
      renderRoomsList(data);
    } catch {
      el.roomsList.innerHTML = `<div class="rooms-lan-hint">No se pudo consultar el servidor de aulas. Ejecuta <code>node server.js</code> para usar Multiusuario.</div>`;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Sincronización de sala, co-validación y chat                        */
  /* ------------------------------------------------------------------ */
  function applyRoomState(room, eventInfo) {
    if (!room) return;
    state.roomState = room;

    if (room.abp) {
      state.unlockedUpTo = Math.max(1, Math.min(5, room.abp.unlockedUpTo || 1));
      state.completed = new Set(Array.isArray(room.abp.completed) ? room.abp.completed : []);
      state.hologramState = room.abp.hologramState || 'faulty';
      state.readCards = new Set(Array.isArray(room.abp.readCards) ? room.abp.readCards : []);
      state.appliedFixes = room.abp.appliedFixes || {};
      state.pendingProposals = room.abp.pendingProposals || {};
      state.draftAuthors = room.abp.draftAuthors || {};
      state.timeline = Array.isArray(room.abp.timeline) ? room.abp.timeline : [];
      state.chat = Array.isArray(room.abp.chat) ? room.abp.chat : [];

      // Sincronizar borradores compartidos en vivo
      const dr = room.abp.drafts;
      if (dr) {
        if (dr[1]) {
          state.draft.facts = { ...(dr[1].facts || {}) };
          if (dr[1].problemOption !== undefined) state.draft.problemOption = dr[1].problemOption;
        }
        if (dr[2]) {
          state.draft.hypotheses = new Set(Array.isArray(dr[2].hypotheses) ? dr[2].hypotheses : []);
        }
        if (dr[3] && dr[3].quizOption !== undefined) {
          state.draft.quizOption = dr[3].quizOption;
        }
        if (dr[4]) {
          state.draft.fixes = { ...(dr[4].fixes || {}) };
        }
      }
    }

    updateDockAndProgress();
    updateTeamUI();
    updateProposalBanner();

    if (eventInfo) {
      if (eventInfo.kind === 'proposal_created') {
        const selfId = MP ? MP.getSelfId() : null;
        if (eventInfo.byId !== selfId) {
          showToast(`${eventInfo.by} propuso solución en E${eventInfo.stationId}. ¡Revísala y confírmala!`, 'success');
        } else {
          showToast(`Propuesta enviada en E${eventInfo.stationId}. Esperando confirmación de un compañero.`, 'success');
        }
      } else if (eventInfo.kind === 'station_confirmed') {
        showToast(`${eventInfo.by} confirmó la propuesta de ${eventInfo.authorName} en E${eventInfo.stationId}.`, 'success');
      } else if (eventInfo.kind === 'fix_applied') {
        showToast(`${eventInfo.by} aplicó ${eventInfo.fixLabel}. ¡Observa el holograma 3D!`, 'success');
      } else if (eventInfo.kind === 'station_complete') {
        showToast(`${eventInfo.by} completó la Estación ${eventInfo.stationId}.`, 'success');
      } else if (eventInfo.kind === 'card_read') {
        showToast(`${eventInfo.by} consultó una ficha técnica en Estación 3.`, 'success');
      } else if (eventInfo.kind === 'room_reset') {
        showToast(`${eventInfo.by} reinició el progreso de ${room.name}.`, 'success');
      }
    }

    // Re-renderizar en vivo el panel abierto para ver los cambios del compañero
    if (state.problemModalOpen && el.problemModalBackdrop && !el.problemModalBackdrop.classList.contains('hidden')) {
      renderProblemModal();
    }
    if (state.currentStationId && el.modalBackdrop && !el.modalBackdrop.classList.contains('hidden')) {
      const sid = state.currentStationId;
      if (sid === 1) renderStation1(STATIONS[0]);
      else if (sid === 2) renderStation2(STATIONS[1]);
      else if (sid === 3) renderStation3(STATIONS[2]);
      else if (sid === 4) renderStation4(STATIONS[3]);
      else if (sid === 5) {
        const reflEl = document.getElementById('reflection-input');
        if (reflEl) state.draft.reflection = reflEl.value;
        renderStation5(STATIONS[4]);
      }
    }
  }

  let pendingBannerStationId = null;

  function updateProposalBanner() {
    if (!el.proposalBanner || !el.proposalBannerText) return;
    if (state.mode !== 'multi' || !state.roomState) {
      el.proposalBanner.classList.add('hidden');
      pendingBannerStationId = null;
      return;
    }

    const selfId = MP ? MP.getSelfId() : null;
    const entries = Object.entries(state.pendingProposals || {}).filter(([, p]) => p && p.byId !== selfId);
    if (entries.length === 0) {
      el.proposalBanner.classList.add('hidden');
      pendingBannerStationId = null;
      return;
    }
    const [sid, prop] = entries[0];
    pendingBannerStationId = Number(sid);
    el.proposalBannerText.textContent = `${prop.byName} propuso solución en Estación ${sid} — requiere tu revisión`;
    el.proposalBanner.classList.remove('hidden');
  }

  function updateTeamUI() {
    if (!el.roomPill || !el.teamPanel) return;
    const isMulti = state.mode === 'multi' && state.roomState;
    el.roomPill.classList.toggle('hidden', !isMulti);
    if (!isMulti) {
      el.teamPanel.classList.add('hidden');
      return;
    }

    const room = state.roomState;
    el.roomPill.textContent = `${room.name} · ${room.userCount}/${room.maxUsers}`;
    el.teamRoomTitle.textContent = room.name;
    el.teamRoomCap.textContent = `${room.userCount}/${room.maxUsers} usuarios conectados`;

    const urls = MP ? MP.getLanUrls() : [];
    if (urls.length > 0) {
      el.teamLanBox.classList.remove('hidden');
      el.teamLanUrl.textContent = `${urls[urls.length - 1]}/`;
    } else {
      el.teamLanBox.classList.add('hidden');
    }

    const focusById = {};
    (room.members || []).forEach((m) => {
      focusById[m.id] = m.focus || 'overview';
    });
    const focusLabel = (f) => {
      if (f === 'problem') return 'Viendo Problema';
      if (f && f.startsWith('E')) return `En ${f}`;
      return 'En el aula';
    };

    const contribs = room.contributions || [];
    const selfId = MP ? MP.getSelfId() : null;
    el.teamMemberList.innerHTML = contribs
      .map((c) => {
        const you = c.id === selfId ? ' (Tú)' : '';
        const statusTxt = c.online ? focusLabel(focusById[c.id]) : 'offline';
        return `
          <div class="team-member-row">
            <span class="avatar-dot" style="background:${escapeHtml(c.avatar.shirt)}"></span>
            <div class="team-member-info">
              <strong>${escapeHtml(c.name)}${you}</strong>
              <small>${escapeHtml(statusTxt)} · ${c.points} pts</small>
            </div>
            <span class="team-member-pct">${c.contributionPct}%</span>
          </div>`;
      })
      .join('');

    if (el.teamChatLog) {
      if (state.chat.length === 0) {
        el.teamChatLog.innerHTML = `<div style="color:#94a3b8;">Sin mensajes aún. Coordina con tu equipo.</div>`;
      } else {
        el.teamChatLog.innerHTML = state.chat
          .map(
            (m) => `<div class="chat-msg"><strong style="color:${escapeHtml(m.color || '#7dd3fc')}">${escapeHtml(m.byName)}:</strong> ${escapeHtml(m.text)}</div>`
          )
          .join('');
        el.teamChatLog.scrollTop = el.teamChatLog.scrollHeight;
      }
    }
  }

  async function joinMultiplayer(opts) {
    const chosenName = String((opts && opts.name) || state.profile.name || '').trim().slice(0, 24);
    if (!chosenName) {
      showWelcomeError('Escribe tu nombre antes de ingresar.');
      if (el.playerNameInput) el.playerNameInput.focus();
      throw new Error('Nombre requerido');
    }

    state.mode = 'multi';
    state.profile.name = chosenName;
    if (opts && opts.avatar) {
      state.profile.avatar = { ...state.profile.avatar, ...opts.avatar };
    }
    saveProfile();
    showWelcomeError('');

    const roomId = (opts && opts.roomId) || state.selectedRoomId || 'auto';
    const joined = await MP.connect(
      {
        name: state.profile.name,
        avatar: state.profile.avatar,
        roomId
      },
      {
        onRoomState: (room, evt) => applyRoomState(room, evt),
        onCollabNotice: (msg) => showToast(msg.message || 'Acción colaborativa requerida.', 'error'),
        onRoomError: (msg) => {
          showWelcomeError(msg.message || 'No se pudo entrar al aula.');
          refreshRoomsList();
        },
        onDisconnected: () => {
          if (state.mode === 'multi') {
            showToast('Se perdió la conexión con el aula multiusuario.', 'error');
          }
        }
      }
    );

    state.started = true;
    if (!state.startedAt) state.startedAt = new Date().toISOString();
    if (el.welcome) el.welcome.classList.add('hidden');
    applyRoomState(joined.room, null);

    if (joined.spawn && el.rig && el.rig.components['student-rig']) {
      el.rig.components['student-rig'].teleportTo(
        { x: joined.spawn.x, y: 1.65, z: joined.spawn.z },
        { x: 0, y: 1.65, z: -2.4 },
        true
      );
    }
    showToast(`Conectado a ${joined.room.name} (${joined.room.userCount}/${joined.room.maxUsers}).`, 'success');
    return joined;
  }

  /* ------------------------------------------------------------------ */
  /* Estado visual de escena 3D (holograma + pizarra panorámica)         */
  /* ------------------------------------------------------------------ */
  function getCurrentMetrics() {
    return computeLiveSystemMetrics(state.appliedFixes, state.completed);
  }

  function updateHologramAndBoard() {
    const m = getCurrentMetrics();
    state.hologramState = m.stageLevel;

    if (el.hologram) {
      el.hologram.setAttribute('architecture-hologram', {
        state: m.stageLevel,
        fixSql: m.hasSql,
        fixPool: m.hasPool,
        fixCache: m.hasCache,
        latencyMs: m.latencyMs,
        errorRatePct: m.errorRatePct,
        cpuPct: m.cpuPct
      });
    }

    if (el.masterBoard && el.masterBoard.components && el.masterBoard.components['problem-master-board']) {
      el.masterBoard.components['problem-master-board'].updateMetrics(m, state.appliedFixes, state.completed.size);
    }

    if (el.holoPill) {
      el.holoPill.className = 'holo-pill ' + m.stageLevel;
      el.holoPill.textContent = `Sistema: ${m.stageLabel} (${m.latencyMs} ms)`;
    }
  }

  function updateStationsVisual() {
    STATIONS.forEach((st) => {
      const ent = document.getElementById('station-entity-' + st.id);
      if (ent) {
        let status = 'locked';
        if (state.completed.has(st.id)) status = 'completed';
        else if (st.id <= state.unlockedUpTo) status = 'active';
        ent.setAttribute('abp-station', 'status', status);
      }
    });
  }

  function updateDockAndProgress() {
    const doneCount = state.completed.size;
    const pct = Math.round((doneCount / STATIONS.length) * 100);
    if (el.progressFill) el.progressFill.style.width = pct + '%';
    if (el.progressLabel) el.progressLabel.textContent = doneCount + '/5 estaciones (' + pct + '%)';

    if (el.dock) {
      const buttons = el.dock.querySelectorAll('.station-btn[data-station]');
      buttons.forEach((btn) => {
        const id = Number(btn.getAttribute('data-station'));
        btn.classList.remove('active', 'completed', 'locked');
        if (id === 0) return;
        if (state.completed.has(id)) btn.classList.add('completed');
        else if (id === state.currentStationId || id === state.unlockedUpTo) btn.classList.add('active');
        else if (id > state.unlockedUpTo) btn.classList.add('locked');
      });
    }

    updateStationsVisual();
    updateHologramAndBoard();
  }

  /* ------------------------------------------------------------------ */
  /* Panel panorámico "Ver Problema General" (texto + visual + bitácora) */
  /* ------------------------------------------------------------------ */
  function renderProblemModal() {
    if (!el.problemModalBody) return;
    const m = getCurrentMetrics();
    const stateLabel = (s) => {
      if (s === 'fixed') return 'Reparado';
      if (s === 'warn') return 'Diagnosticado';
      if (s === 'off') return 'Inactivo';
      if (s === 'standby') return 'Pendiente';
      if (s === 'active') return '640 usuarios';
      return 'Crítico';
    };

    const barColor = (val, goodMax, midMax) => (val <= goodMax ? '#059669' : (val <= midMax ? '#0891b2' : '#dc2626'));
    const latPct = Math.max(3, Math.round((m.latencyMs / 8400) * 100));
    const errPct = Math.max(3, Math.round((m.errorRatePct / 34) * 100));
    const cpuPct = Math.max(6, m.cpuPct);

    const symptomsHtml = PROBLEM_OVERVIEW.symptoms
      .map((s) => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.detail)}</li>`)
      .join('');

    const patchesHtml = PROBLEM_OVERVIEW.patches
      .map((p) => {
        const info = state.appliedFixes[p.id];
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 8px;margin-bottom:5px;border-radius:6px;background:${info ? '#dcfce7' : '#fef2f2'};border:1px solid ${info ? '#86efac' : '#fecaca'};font-size:12px;">
          <span><strong>${info ? '✓' : '○'} ${escapeHtml(p.shortLabel)}</strong></span>
          <span style="color:${info ? '#065f46' : '#991b1b'};font-weight:600;">${info ? (state.mode === 'multi' ? `Por ${escapeHtml(info.byName)}` : 'Aplicado') : 'Pendiente (E4)'}</span>
        </div>`;
      })
      .join('');

    const timelineHtml = state.timeline.length > 0
      ? [...state.timeline]
          .reverse()
          .map((t) => `<div class="timeline-item"><span class="avatar-dot" style="width:9px;height:9px;background:${escapeHtml(t.color || '#1d63b8')}"></span><strong>${escapeHtml(t.byName)}</strong>: ${escapeHtml(t.text)} <span style="margin-left:auto;color:#94a3b8;font-size:10px;">${escapeHtml(t.ts)}</span></div>`)
          .join('')
      : `<div style="color:#64748b;">Aún no hay cambios aplicados. Avanza por las estaciones 1 a 4 para ver la recuperación en tiempo real.</div>`;

    el.problemModalBody.innerHTML = `
      <div class="problem-grid">
        <div class="problem-card">
          <h4>¿Cuál es el problema?</h4>
          <p style="font-size:12.8px;margin-bottom:8px;">${escapeHtml(PROBLEM_OVERVIEW.whatFails)}</p>
          <p style="font-size:12.3px;color:#475569;margin-bottom:6px;"><strong>Impacto:</strong> ${escapeHtml(PROBLEM_OVERVIEW.whyItMatters)}</p>
          <ul class="symptom-list">${symptomsHtml}</ul>
        </div>

        <div class="problem-card">
          <h4>Estado en vivo: ${escapeHtml(m.stageLabel)}</h4>
          <div class="live-bar-item">
            <div class="live-bar-head"><span>Latencia promedio</span><span style="color:${barColor(m.latencyMs, 200, 1000)}">${m.latencyMs} ms / meta ≤ 200</span></div>
            <div class="live-bar-track"><div class="live-bar-fill" style="width:${latPct}%;background:${barColor(m.latencyMs, 200, 1000)}"></div></div>
          </div>
          <div class="live-bar-item">
            <div class="live-bar-head"><span>Errores HTTP 503</span><span style="color:${barColor(m.errorRatePct, 1, 5)}">${m.errorRatePct}% / meta &lt; 1%</span></div>
            <div class="live-bar-track"><div class="live-bar-fill" style="width:${errPct}%;background:${barColor(m.errorRatePct, 1, 5)}"></div></div>
          </div>
          <div class="live-bar-item">
            <div class="live-bar-head"><span>CPU Base de Datos</span><span style="color:${barColor(m.cpuPct, 30, 45)}">${m.cpuPct}% / meta ≤ 30%</span></div>
            <div class="live-bar-track"><div class="live-bar-fill" style="width:${cpuPct}%;background:${barColor(m.cpuPct, 30, 45)}"></div></div>
          </div>
          <div style="font-size:11.6px;font-weight:700;color:${m.hasSql ? '#059669' : '#dc2626'};margin:6px 0 8px 0;">
            Seguridad SQL: ${escapeHtml(m.sqlSecurity.toUpperCase())}
          </div>
          ${patchesHtml}
        </div>
      </div>

      <div class="modal-section-title" style="margin-top:4px;">Diagrama de arquitectura en tiempo real</div>
      <div class="arch-live-row">
        <div class="arch-node-chip ${m.nodes.client.state}"><strong>Clientes</strong><span>${stateLabel(m.nodes.client.state)}</span></div>
        <span class="arch-arrow">→</span>
        <div class="arch-node-chip ${m.nodes.api.state}"><strong>API Gateway</strong><span>${stateLabel(m.nodes.api.state)}</span></div>
        <span class="arch-arrow">→</span>
        <div class="arch-node-chip ${m.nodes.pool.state}"><strong>Pool API</strong><span>${stateLabel(m.nodes.pool.state)}</span></div>
        <span class="arch-arrow">→</span>
        <div class="arch-node-chip ${m.nodes.db.state}"><strong>BD SQL</strong><span>${stateLabel(m.nodes.db.state)}</span></div>
        <span class="arch-arrow">+</span>
        <div class="arch-node-chip ${m.nodes.cache.state}"><strong>Caché Redis</strong><span>${stateLabel(m.nodes.cache.state)}</span></div>
      </div>

      <div class="modal-section-title">Bitácora de recuperación en vivo</div>
      <div class="timeline-box">${timelineHtml}</div>
    `;
  }

  function openProblemModal() {
    if (!state.started) {
      startExperience(false);
    }
    state.problemModalOpen = true;
    renderProblemModal();
    el.problemModalBackdrop.classList.remove('hidden');
    emitFocus('problem');
  }

  function closeProblemModal() {
    state.problemModalOpen = false;
    if (el.problemModalBackdrop) el.problemModalBackdrop.classList.add('hidden');
    if (!state.currentStationId) emitFocus('overview');
  }

  /* ------------------------------------------------------------------ */
  /* Puntajes, finalización y helpers de co-validación                   */
  /* ------------------------------------------------------------------ */
  function computeFinalScore() {
    const tel = window.__ABP_TELEMETRY__;
    const totalAttempts = [1, 2, 3, 4].reduce((acc, id) => acc + ((tel && tel.attempts[id]) || 1), 0);
    // 1 intento esperado en E1, E2 y E3 + 3 parches individuales en E4 = 6
    const extraErrors = Math.max(0, totalAttempts - 6);
    const completedRatio = state.completed.size / STATIONS.length;
    const raw = Math.round(completedRatio * 100 - extraErrors * 4);
    state.finalScore = Math.max(0, Math.min(100, raw));
    return state.finalScore;
  }

  function computeSusScore() {
    const sus = state.draft.sus;
    let sum = 0;
    for (let i = 0; i < 10; i++) {
      const val = Number(sus[i]);
      if (!val || val < 1 || val > 5) return null;
      sum += i % 2 === 0 ? val - 1 : 5 - val;
    }
    return Number((sum * 2.5).toFixed(1));
  }

  function markStationCompleted(stationId, extraPayload) {
    state.completed.add(stationId);
    if (stationId < STATIONS.length && state.unlockedUpTo < stationId + 1) {
      state.unlockedUpTo = stationId + 1;
    }
    if (window.__ABP_TELEMETRY__) {
      window.__ABP_TELEMETRY__.stationTimestamps[stationId] = Math.round(performance.now());
    }
    if (stationId === 5) {
      state.finishedAt = new Date().toISOString();
      computeFinalScore();
    }
    if (state.mode === 'single') {
      addLocalTimeline(`Completó la Estación ${stationId}.`);
    }
    updateDockAndProgress();
    saveState();

    if (state.mode === 'multi' && MP && MP.isConnected()) {
      MP.sendStationComplete({
        stationId,
        reflection: extraPayload && extraPayload.reflection ? extraPayload.reflection : undefined,
        susScore: extraPayload && extraPayload.susScore !== undefined ? extraPayload.susScore : undefined
      });
    }
  }

  function teleportToPreset(presetId, instant) {
    const preset = CAMERA_PRESETS[presetId];
    if (!preset || !el.rig || !el.rig.components['student-rig']) return;
    if (presetId === 0) {
      el.rig.components['student-rig'].teleportTo(preset.pos, preset.look, !!instant);
    } else {
      el.rig.components['student-rig'].teleportTo(preset.camPos, preset.camLook, !!instant);
    }
  }

  function closeModal() {
    if (el.modalBackdrop) el.modalBackdrop.classList.add('hidden');
    state.currentStationId = null;
    updateDockAndProgress();
    if (!state.problemModalOpen) emitFocus('overview');
  }

  function showFeedbackInModal(html, type) {
    const existing = el.modalBody.querySelector('.feedback-banner');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.className = 'feedback-banner ' + type;
    div.innerHTML = html;
    el.modalBody.appendChild(div);
    div.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function recordAttempt(stationId) {
    if (window.__ABP_TELEMETRY__) {
      window.__ABP_TELEMETRY__.attempts[stationId] = (window.__ABP_TELEMETRY__.attempts[stationId] || 0) + 1;
    }
  }

  function renderPendingBoxHtml(stationId) {
    if (!isCollabActive()) return '';
    const prop = state.pendingProposals && state.pendingProposals[stationId];
    if (!prop || state.completed.has(stationId)) return '';
    const selfId = MP ? MP.getSelfId() : null;
    if (prop.byId === selfId) {
      return `<div class="pending-box"><strong>Propuesta enviada.</strong> Esperando que un compañero revise y confirme la Estación ${stationId}.</div>`;
    }
    return `<div class="pending-box"><strong>${escapeHtml(prop.byName)}</strong> propuso esta solución en la Estación ${stationId}. Revisa las respuestas y pulsa el botón verde para co-validarla (+15 pts).</div>`;
  }

  function setupStationFooter(stationId, defaultLabel, onValidateCorrect) {
    const collab = isCollabActive();
    const prop = collab && state.pendingProposals ? state.pendingProposals[stationId] : null;
    const selfId = MP ? MP.getSelfId() : null;
    const isCompleted = state.completed.has(stationId);

    if (collab && !isCompleted && prop && prop.byId !== selfId) {
      el.modalFooter.innerHTML = `
        <button type="button" class="btn btn-secondary" id="btn-modal-close-alt">Explorar aula</button>
        <button type="button" class="btn btn-success" id="btn-confirm-peer">Confirmar propuesta de ${escapeHtml(prop.byName)}</button>
      `;
      document.getElementById('btn-modal-close-alt').onclick = closeModal;
      document.getElementById('btn-confirm-peer').onclick = () => {
        MP.sendConfirmStation(stationId);
      };
      return;
    }

    const btnText = collab && !isCompleted ? 'Proponer solución del equipo' : defaultLabel;
    el.modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary" id="btn-modal-close-alt">Explorar aula</button>
      <button type="button" class="btn btn-primary" id="btn-verify-s${stationId}">${btnText}</button>
    `;
    document.getElementById('btn-modal-close-alt').onclick = closeModal;
    document.getElementById(`btn-verify-s${stationId}`).onclick = onValidateCorrect;
  }

  /* ------------------------------------------------------------------ */
  /* Renderizado de estaciones 1–5                                       */
  /* ------------------------------------------------------------------ */
  function renderStation1(st) {
    let html = `<div class="context-box"><strong>Escenario:</strong> ${st.scenarioText}</div>`;
    html += `<div class="modal-section-title">A. Clasifica cada enunciado (hecho vs. suposición)</div>`;
    st.facts.forEach((f) => {
      const val = state.draft.facts[f.id] || '';
      html += `
        <div class="fact-row">
          <span>${f.text} ${authorBadgeHtml('1.' + f.id)}</span>
          <select data-fact-id="${f.id}" aria-label="Clasificar enunciado ${f.id}">
            <option value="">Seleccionar...</option>
            <option value="hecho" ${val === 'hecho' ? 'selected' : ''}>Hecho verificado</option>
            <option value="suposicion" ${val === 'suposicion' ? 'selected' : ''}>Suposición</option>
          </select>
        </div>`;
    });
    html += `<div class="modal-section-title">B. ${st.problemQuestion} ${authorBadgeHtml('1.problem')}</div><div class="option-list">`;
    st.problemOptions.forEach((opt) => {
      const checked = state.draft.problemOption === opt.id ? 'checked' : '';
      html += `
        <label class="option-item">
          <input type="radio" name="e1-problem" value="${opt.id}" ${checked} />
          <span>${opt.label}</span>
        </label>`;
    });
    html += `</div>${renderPendingBoxHtml(1)}`;
    el.modalBody.innerHTML = html;

    el.modalBody.querySelectorAll('select[data-fact-id]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const key = e.target.getAttribute('data-fact-id');
        state.draft.facts[key] = e.target.value;
        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendDraftUpdate({ stationId: 1, field: 'fact', key, value: e.target.value });
        }
      });
    });
    el.modalBody.querySelectorAll('input[name="e1-problem"]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        state.draft.problemOption = e.target.value;
        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendDraftUpdate({ stationId: 1, field: 'problemOption', value: e.target.value });
        }
      });
    });

    setupStationFooter(1, 'Validar planteamiento', () => {
      recordAttempt(1);
      const allFactsClassified = st.facts.every((f) => Boolean(state.draft.facts[f.id]));
      if (!allFactsClassified || !state.draft.problemOption) {
        showFeedbackInModal('Completa la clasificación de los 4 enunciados y elige un enunciado central.', 'error');
        return;
      }
      const wrongFacts = st.facts.filter((f) => state.draft.facts[f.id] !== f.answer);
      const selectedOpt = st.problemOptions.find((o) => o.id === state.draft.problemOption);
      if (wrongFacts.length > 0 || !selectedOpt || !selectedOpt.correct) {
        showFeedbackInModal(
          `Revisa tu análisis: ${wrongFacts.length} clasificación(es) no distinguen evidencia de opinión` +
            (!selectedOpt || !selectedOpt.correct ? ' y el enunciado central elegido no ataca la causa técnica.' : '.'),
          'error'
        );
        return;
      }
      if (isCollabActive()) {
        MP.sendProposeStation(1);
        return;
      }
      markStationCompleted(1);
      showFeedbackInModal(
        '¡Correcto! Separaste hechos observables de suposiciones y delimitaste el problema. Se desbloqueó la Estación 2 (Diagnóstico).',
        'success'
      );
      showToast('Estación 1 completada. Avanza a la Estación 2.', 'success');
    });
  }

  function renderStation2(st) {
    let html = `<div class="modal-section-title">Logs capturados del rack de servidores</div>`;
    html += `<div class="log-box">`;
    st.logs.forEach((l) => {
      const cls = l.level === 'err' ? 'log-err' : 'log-warn';
      html += `<div class="${cls}">${l.text}</div>`;
    });
    html += `</div>`;
    html += `<div class="modal-section-title">${st.hypothesesPrompt}</div><div class="option-list">`;
    st.hypotheses.forEach((h) => {
      const checked = state.draft.hypotheses.has(h.id) ? 'checked' : '';
      html += `
        <label class="option-item">
          <input type="checkbox" data-hyp-id="${h.id}" ${checked} />
          <span>${h.label} ${authorBadgeHtml('2.' + h.id)}</span>
        </label>`;
    });
    html += `</div>${renderPendingBoxHtml(2)}`;
    el.modalBody.innerHTML = html;

    el.modalBody.querySelectorAll('input[data-hyp-id]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-hyp-id');
        if (e.target.checked) state.draft.hypotheses.add(id);
        else state.draft.hypotheses.delete(id);
        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendDraftUpdate({ stationId: 2, field: 'hypothesis', key: id, checked: e.target.checked });
        }
      });
    });

    setupStationFooter(2, 'Confirmar causas raíz', () => {
      recordAttempt(2);
      const expected = st.hypotheses.filter((h) => h.correct).map((h) => h.id);
      const chosen = Array.from(state.draft.hypotheses);
      const exactMatch = expected.length === chosen.length && expected.every((id) => state.draft.hypotheses.has(id));
      if (!exactMatch) {
        showFeedbackInModal(
          `Selecciona exactamente las 3 causas respaldadas por los logs (SQL sin índice/parametrizar, fuga en pool y falta de caché). Elegiste ${chosen.length}.`,
          'error'
        );
        return;
      }
      if (isCollabActive()) {
        MP.sendProposeStation(2);
        return;
      }
      markStationCompleted(2);
      showFeedbackInModal(
        '¡Diagnóstico confirmado! El holograma central y la pizarra pasaron a ámbar (DIAGNOSTICADO). Se desbloqueó la Estación 3.',
        'success'
      );
      showToast('Holograma actualizado a DIAGNOSTICADO.', 'success');
    });
  }

  function renderStation3(st) {
    let html = `<p>Revisa las 3 fichas técnicas de la biblioteca virtual antes de responder la verificación conceptual.</p>`;
    st.cards.forEach((c) => {
      const isRead = state.readCards.has(c.id);
      html += `
        <div class="research-card ${isRead ? 'read' : ''}" data-card-box="${c.id}">
          <div class="research-card-head">
            <div>
              <strong>${c.title}</strong>
              <div style="font-size:11px;color:#64748b;">${c.tag}</div>
            </div>
            <button type="button" class="btn btn-sm ${isRead ? 'btn-success' : 'btn-secondary'}" data-read-btn="${c.id}">
              ${isRead ? 'Leída ✓' : 'Abrir ficha'}
            </button>
          </div>
          <div class="research-card-body ${isRead ? '' : 'hidden'}" data-card-body="${c.id}">${c.content}</div>
        </div>`;
    });

    html += `<div class="modal-section-title">${st.quizQuestion} ${authorBadgeHtml('3.quiz')}</div><div class="option-list">`;
    st.quizOptions.forEach((o) => {
      const checked = state.draft.quizOption === o.id ? 'checked' : '';
      html += `
        <label class="option-item">
          <input type="radio" name="e3-quiz" value="${o.id}" ${checked} />
          <span>${o.label}</span>
        </label>`;
    });
    html += `</div>${renderPendingBoxHtml(3)}`;
    el.modalBody.innerHTML = html;

    el.modalBody.querySelectorAll('button[data-read-btn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const cid = e.target.getAttribute('data-read-btn');
        state.readCards.add(cid);
        const body = el.modalBody.querySelector(`[data-card-body="${cid}"]`);
        const box = el.modalBody.querySelector(`[data-card-box="${cid}"]`);
        if (body) body.classList.remove('hidden');
        if (box) box.classList.add('read');
        e.target.textContent = 'Leída ✓';
        e.target.className = 'btn btn-sm btn-success';
        saveState();
        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendCardRead(cid);
        }
      });
    });

    el.modalBody.querySelectorAll('input[name="e3-quiz"]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        state.draft.quizOption = e.target.value;
        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendDraftUpdate({ stationId: 3, field: 'quizOption', value: e.target.value });
        }
      });
    });

    setupStationFooter(3, 'Comprobar aprendizaje', () => {
      recordAttempt(3);
      if (state.readCards.size < st.cards.length) {
        showFeedbackInModal(`Abre las ${st.cards.length} fichas técnicas para completar la consulta autodirigida (llevas ${state.readCards.size}).`, 'error');
        return;
      }
      const chosen = st.quizOptions.find((o) => o.id === state.draft.quizOption);
      if (!chosen || !chosen.correct) {
        showFeedbackInModal('Revisa la Ficha 1: la respuesta correcta combina indexación compuesta y consultas preparadas.', 'error');
        return;
      }
      if (isCollabActive()) {
        MP.sendProposeStation(3);
        return;
      }
      markStationCompleted(3);
      showFeedbackInModal(
        '¡Verificación aprobada! Ya puedes aplicar los 3 parches paso a paso en la Estación 4.',
        'success'
      );
      showToast('Estación 3 completada. Dirígete al laboratorio (Estación 4).', 'success');
    });
  }

  function renderStation4(st) {
    const m = getCurrentMetrics();
    const collabMsg = isCollabActive()
      ? `<div class="context-box" style="font-size:12.2px;"><strong>Modo colaborativo activo:</strong> cada integrante puede aplicar hasta <strong>2 de los 3 parches</strong>; otro compañero debe aplicar el último para completar la arquitectura.</div>`
      : '';

    let html = `
      ${collabMsg}
      <div class="metrics-compare" style="margin-top:4px;">
        <div class="metric-tile">
          <small>Latencia actual</small>
          <span class="after" style="color:${m.latencyMs <= 200 ? '#059669' : '#d97706'}">${m.latencyMs} ms</span>
        </div>
        <div class="metric-tile">
          <small>Errores HTTP 503</small>
          <span class="after" style="color:${m.errorRatePct <= 1 ? '#059669' : '#d97706'}">${m.errorRatePct}%</span>
        </div>
        <div class="metric-tile">
          <small>CPU BD</small>
          <span class="after" style="color:${m.cpuPct <= 30 ? '#059669' : '#d97706'}">${m.cpuPct}%</span>
        </div>
      </div>`;

    st.fixes.forEach((fx) => {
      const appliedInfo = state.appliedFixes[fx.id];
      const badgeTxt = appliedInfo
        ? (state.mode === 'multi' ? `Aplicado por ${appliedInfo.byName} ✓` : 'Aplicado ✓')
        : 'Pendiente';

      html += `
        <div class="code-fix-group ${appliedInfo ? 'applied' : ''}">
          <div class="code-fix-head">
            <h4>${fx.title} ${authorBadgeHtml('4.' + fx.id)}</h4>
            <span class="patch-status-badge ${appliedInfo ? 'ok' : ''}">${escapeHtml(badgeTxt)}</span>
          </div>
          <div class="code-snippet">Actual: ${fx.currentCode}</div>
          <div class="option-list">`;

      fx.options.forEach((opt) => {
        const checked = (state.draft.fixes[fx.id] === opt.id) || (appliedInfo && opt.correct) ? 'checked' : '';
        html += `
          <label class="option-item">
            <input type="radio" name="fix-${fx.id}" value="${opt.id}" ${checked} ${appliedInfo ? 'disabled' : ''} />
            <span style="font-family:Consolas,monospace;font-size:11.3px;white-space:pre-wrap;">${opt.label}</span>
          </label>`;
      });

      html += `</div>`;
      if (appliedInfo) {
        html += `<div class="patch-impact-note">Impacto: ${escapeHtml(fx.impactNote)}</div>`;
      } else {
        html += `<button type="button" class="btn btn-sm btn-success" data-apply-fix="${fx.id}">Aplicar ${escapeHtml(fx.shortTitle)}</button>`;
      }
      html += `</div>`;
    });

    el.modalBody.innerHTML = html;

    st.fixes.forEach((fx) => {
      el.modalBody.querySelectorAll(`input[name="fix-${fx.id}"]`).forEach((inp) => {
        inp.addEventListener('change', (e) => {
          state.draft.fixes[fx.id] = e.target.value;
          if (state.mode === 'multi' && MP && MP.isConnected()) {
            MP.sendDraftUpdate({ stationId: 4, field: 'fix', key: fx.id, value: e.target.value });
          }
        });
      });
    });

    el.modalBody.querySelectorAll('button[data-apply-fix]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fixId = btn.getAttribute('data-apply-fix');
        const fx = st.fixes.find((f) => f.id === fixId);
        if (!fx) return;
        recordAttempt(4);
        const chosenId = state.draft.fixes[fixId];
        if (!chosenId) {
          showFeedbackInModal(`Selecciona primero una opción en "${fx.shortTitle}".`, 'error');
          return;
        }
        const opt = fx.options.find((o) => o.id === chosenId);
        if (!opt || !opt.correct) {
          showFeedbackInModal(`La opción elegida en "${fx.shortTitle}" no resuelve el cuello de botella. Revisa la Estación 3.`, 'error');
          return;
        }

        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendApplyFix(fixId);
          return;
        }

        // Modo Monousuario: aplicar parche individual inmediatamente y actualizar 3D
        state.appliedFixes[fixId] = {
          byName: getMyDisplayName(),
          color: state.profile.avatar.shirt,
          ts: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })
        };
        const after = getCurrentMetrics();
        addLocalTimeline(`Aplicó ${fx.shortTitle} → Latencia ${after.latencyMs} ms, CPU ${after.cpuPct}%.`);

        const allDone = st.fixes.every((f) => Boolean(state.appliedFixes[f.id]));
        if (allDone) {
          markStationCompleted(4);
          showToast('¡Arquitectura ÓPTIMA! Estación 4 completada (145 ms).', 'success');
        } else {
          updateDockAndProgress();
          saveState();
          showToast(`${fx.shortTitle} aplicado → ${after.latencyMs} ms (${after.fixCount}/3).`, 'success');
        }
        renderStation4(st);
      });
    });

    const appliedCount = Object.keys(state.appliedFixes).length;
    el.modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary" id="btn-open-problem-s4">Ver Problema General</button>
      <span style="font-size:12px;font-weight:700;color:${appliedCount === 3 ? '#059669' : '#0b3b60'};">Parches aplicados: ${appliedCount}/3</span>
    `;
    document.getElementById('btn-open-problem-s4').onclick = () => {
      closeModal();
      openProblemModal();
    };
  }

  function renderContributionsBlock() {
    if (state.mode !== 'multi' || !state.roomState) return '';
    const room = state.roomState;
    const rows = (room.contributions || [])
      .map((c) => {
        const actionsTxt = c.actions && c.actions.length
          ? c.actions.join(', ')
          : (c.stationsCompleted.length ? `E${c.stationsCompleted.join(', E')}` : '—');
        const statusTag = c.online ? '' : ' <span class="status-tag-off">offline</span>';
        const reflHtml = c.reflection ? `<span class="contrib-refl">“${escapeHtml(c.reflection)}”</span>` : '';
        return `
          <tr>
            <td>
              <div class="contrib-name-cell">
                <span class="avatar-dot" style="background:${escapeHtml(c.avatar.shirt)}"></span>
                <div>
                  <strong>${escapeHtml(c.name)}</strong>${statusTag}
                  <div style="font-size:10.5px;color:#64748b;">${escapeHtml(accessoryLabel(c.avatar.accessory))}</div>
                  ${reflHtml}
                </div>
              </div>
            </td>
            <td style="font-size:11px;">${escapeHtml(actionsTxt)}</td>
            <td><strong>${c.points} pts</strong></td>
            <td>
              <div class="contrib-bar-track"><div class="contrib-bar-fill" style="width:${c.contributionPct}%"></div></div>
              <strong>${c.contributionPct}%</strong>
            </td>
          </tr>`;
      })
      .join('');

    return `
      <div class="contrib-section">
        <div class="modal-section-title" style="margin-top:0;">Contribuciones del equipo en ${escapeHtml(room.name)} (${room.userCount}/${room.maxUsers})</div>
        <table class="contrib-table">
          <thead>
            <tr>
              <th>Integrante y reflexión</th>
              <th>Roles y aportes</th>
              <th>Puntos</th>
              <th>Participación</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  function renderStation5(st) {
    const score = computeFinalScore();
    const bm = ABP_CASE.beforeMetrics;
    const am = ABP_CASE.afterMetrics;
    let html = `
      <div class="modal-section-title">Comparativa técnica: Antes vs. Después (escenario simulado)</div>
      <div class="metrics-compare">
        <div class="metric-tile">
          <small>Latencia promedio</small>
          <span class="before">${bm.latencyMs} ms</span>
          <span class="after">${am.latencyMs} ms</span>
        </div>
        <div class="metric-tile">
          <small>Tasa de error HTTP 503</small>
          <span class="before">${bm.errorRatePct}%</span>
          <span class="after">${am.errorRatePct}%</span>
        </div>
        <div class="metric-tile">
          <small>CPU de base de datos</small>
          <span class="before">${bm.cpuPct}%</span>
          <span class="after">${am.cpuPct}%</span>
        </div>
      </div>

      ${renderContributionsBlock()}

      <div class="summary-strip">
        <div class="summary-box">Estaciones completadas <strong>${state.completed.size} / 5</strong></div>
        <div class="summary-box">Puntaje de desempeño ABP <strong id="final-score-text">${score} / 100</strong></div>
      </div>

      <div class="modal-section-title">${st.reflectionPrompt}</div>
      <textarea id="reflection-input" rows="3" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-family:inherit;font-size:12.8px;" placeholder="${st.reflectionPlaceholder}">${escapeHtml(state.draft.reflection || '')}</textarea>

      <div class="modal-section-title">Cuestionario opcional de usabilidad SUS (Brooke, 1996)</div>
      <p style="font-size:11.8px;color:#64748b;margin-top:-4px;">Escala de 1 (muy en desacuerdo) a 5 (muy de acuerdo).</p>
      <table class="sus-table">
        <tbody>`;
    st.susItems.forEach((item, idx) => {
      const val = state.draft.sus[idx] || '';
      html += `
        <tr>
          <td>${idx + 1}. ${item}</td>
          <td>
            <select data-sus-idx="${idx}" aria-label="SUS ítem ${idx + 1}">
              <option value="">—</option>
              <option value="1" ${val == 1 ? 'selected' : ''}>1</option>
              <option value="2" ${val == 2 ? 'selected' : ''}>2</option>
              <option value="3" ${val == 3 ? 'selected' : ''}>3</option>
              <option value="4" ${val == 4 ? 'selected' : ''}>4</option>
              <option value="5" ${val == 5 ? 'selected' : ''}>5</option>
            </select>
          </td>
        </tr>`;
    });
    html += `</tbody></table>
      <div id="sus-result-label" style="margin-top:8px;font-size:12.5px;font-weight:700;color:#0b3b60;">
        ${state.susScore !== null ? 'Puntaje SUS calculado: ' + state.susScore + ' / 100' : 'Puntaje SUS: pendiente de completar los 10 ítems.'}
      </div>`;

    el.modalBody.innerHTML = html;

    const refl = document.getElementById('reflection-input');
    refl.addEventListener('input', (e) => {
      state.draft.reflection = e.target.value;
    });

    el.modalBody.querySelectorAll('select[data-sus-idx]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const idx = Number(e.target.getAttribute('data-sus-idx'));
        state.draft.sus[idx] = e.target.value ? Number(e.target.value) : null;
        const sc = computeSusScore();
        state.susScore = sc;
        const lbl = document.getElementById('sus-result-label');
        if (lbl) {
          lbl.textContent = sc !== null ? 'Puntaje SUS calculado: ' + sc + ' / 100' : 'Puntaje SUS: pendiente de completar los 10 ítems.';
        }
      });
    });

    el.modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary" id="btn-export-json">Exportar telemetría JSON</button>
      <button type="button" class="btn btn-success" id="btn-finish-s5">Finalizar ciclo ABP</button>
    `;
    document.getElementById('btn-export-json').onclick = exportTelemetryJSON;
    document.getElementById('btn-finish-s5').onclick = () => {
      recordAttempt(5);
      const reflectionText = (state.draft.reflection || '').trim();
      if (reflectionText.length < 15) {
        showFeedbackInModal('Escribe una reflexión breve (mínimo 15 caracteres) antes de finalizar el ciclo ABP.', 'error');
        return;
      }
      state.susScore = computeSusScore();
      markStationCompleted(5, { reflection: reflectionText, susScore: state.susScore });
      const finalEl = document.getElementById('final-score-text');
      if (finalEl) finalEl.textContent = state.finalScore + ' / 100';
      showFeedbackInModal(
        `¡Ciclo ABP completado! Puntaje de desempeño: ${state.finalScore}/100.` +
          (state.susScore !== null ? ` Puntaje SUS registrado: ${state.susScore}/100.` : '') +
          ' Puedes exportar la telemetría y las contribuciones en JSON.',
        'success'
      );
      showToast('Experiencia ABP finalizada con éxito.', 'success');
    };
  }

  function openStation(stationId, skipTeleport) {
    const st = STATIONS.find((s) => s.id === stationId);
    if (!st) return;

    if (!state.started) {
      startExperience(false);
    }

    if (stationId > state.unlockedUpTo) {
      showToast(`Completa primero la Estación ${state.unlockedUpTo} para desbloquear ${st.shortLabel}.`, 'error');
      return;
    }

    closeProblemModal();
    state.currentStationId = stationId;
    if (!skipTeleport) {
      teleportToPreset(stationId, false);
    }

    el.modalSubtitle.textContent = st.subtitle;
    el.modalTitle.textContent = st.title;

    if (stationId === 1) renderStation1(st);
    else if (stationId === 2) renderStation2(st);
    else if (stationId === 3) renderStation3(st);
    else if (stationId === 4) renderStation4(st);
    else if (stationId === 5) renderStation5(st);

    el.modalBackdrop.classList.remove('hidden');
    updateDockAndProgress();
    emitFocus(`E${stationId}`);
  }

  function buildTelemetryExport() {
    const m = getCurrentMetrics();
    return {
      caseId: ABP_CASE.id,
      group: ABP_CASE.group,
      mode: state.mode,
      profile: {
        name: getMyDisplayName(),
        avatar: { ...state.profile.avatar }
      },
      room: state.roomState
        ? {
            id: state.roomState.id,
            name: state.roomState.name,
            userCount: state.roomState.userCount,
            maxUsers: state.roomState.maxUsers
          }
        : null,
      contributions: state.roomState ? state.roomState.contributions : null,
      appliedFixes: state.appliedFixes,
      liveMetrics: {
        latencyMs: m.latencyMs,
        errorRatePct: m.errorRatePct,
        cpuPct: m.cpuPct,
        sqlSecurity: m.sqlSecurity
      },
      exportedAt: new Date().toISOString(),
      startedAt: state.startedAt,
      finishedAt: state.finishedAt,
      completedStations: Array.from(state.completed),
      hologramState: state.hologramState,
      finalScore: state.finalScore,
      susScore: state.susScore,
      reflectionLength: (state.draft.reflection || '').trim().length,
      telemetry: window.__ABP_TELEMETRY__ || {}
    };
  }

  function exportTelemetryJSON() {
    const payload = buildTelemetryExport();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'telemetria_aula3d_abp.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    window.__ABP_LAST_EXPORT__ = payload;
    showToast('Archivo telemetria_aula3d_abp.json exportado.', 'success');
    return payload;
  }

  function startExperience(moveToOverview) {
    state.started = true;
    if (!state.startedAt) state.startedAt = new Date().toISOString();
    if (el.welcome) el.welcome.classList.add('hidden');
    if (moveToOverview !== false) {
      teleportToPreset(0, true);
    }
    updateDockAndProgress();
    updateTeamUI();
  }

  function resetExperience() {
    if (state.mode === 'multi' && MP && MP.isConnected()) {
      MP.sendRoomReset();
      state.draft = { facts: {}, problemOption: null, hypotheses: new Set(), quizOption: null, fixes: {}, reflection: '', sus: {} };
      state.susScore = null;
      state.finalScore = 0;
      closeModal();
      closeProblemModal();
      teleportToPreset(0, false);
      return;
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* noop */
    }
    state.unlockedUpTo = 1;
    state.completed = new Set();
    state.hologramState = 'faulty';
    state.readCards = new Set();
    state.appliedFixes = {};
    state.pendingProposals = {};
    state.timeline = [];
    state.draft = { facts: {}, problemOption: null, hypotheses: new Set(), quizOption: null, fixes: {}, reflection: '', sus: {} };
    state.susScore = null;
    state.finalScore = 0;
    state.finishedAt = null;
    if (window.__ABP_TELEMETRY__) {
      window.__ABP_TELEMETRY__.attempts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      window.__ABP_TELEMETRY__.stationTimestamps = {};
    }
    closeModal();
    closeProblemModal();
    teleportToPreset(0, false);
    updateDockAndProgress();
    showToast('Progreso reiniciado al estado inicial.', 'success');
  }

  function updateTelemetryUI(tel) {
    if (!el.telemetryPanel || el.telemetryPanel.classList.contains('hidden')) return;
    const set = (id, v) => {
      const node = document.getElementById(id);
      if (node) node.textContent = v;
    };
    set('tel-fps', `${tel.fpsCurrent} (prom ${tel.fpsAvg})`);
    set('tel-frametime', `${tel.frameTimeMs} ms`);
    set('tel-draws', String(tel.drawCalls));
    set('tel-tris', String(tel.triangles));
    set('tel-geoms', `${tel.geometries} / ${tel.textures}`);
    set('tel-heap', tel.jsHeapMB !== null ? `${tel.jsHeapMB} MB` : 'N/D');
    set('tel-load', tel.sceneLoadedMs !== null ? `${tel.sceneLoadedMs} ms` : '...');
  }

  function bindEvents() {
    if (el.modeSingle) el.modeSingle.addEventListener('click', () => setMode('single'));
    if (el.modeMulti) el.modeMulti.addEventListener('click', () => setMode('multi'));
    if (el.btnRoomsRefresh) el.btnRoomsRefresh.addEventListener('click', refreshRoomsList);
    if (el.btnRoomNew) {
      el.btnRoomNew.addEventListener('click', () => {
        state.selectedRoomId = 'new';
        refreshRoomsList();
      });
    }

    if (el.btnStart) {
      el.btnStart.addEventListener('click', async () => {
        const cleanName = String(state.profile.name || '').trim();
        if (!cleanName) {
          showWelcomeError('Escribe tu nombre antes de ingresar al Aula 3D (el avatar es opcional).');
          if (el.playerNameInput) el.playerNameInput.focus();
          return;
        }
        state.profile.name = cleanName.slice(0, 24);
        saveProfile();
        showWelcomeError('');

        if (state.mode === 'multi') {
          el.btnStart.disabled = true;
          try {
            await joinMultiplayer();
          } catch {
            /* error ya mostrado en #welcome-error */
          } finally {
            el.btnStart.disabled = false;
          }
        } else {
          startExperience(true);
        }
      });
    }

    if (el.btnProblem) el.btnProblem.addEventListener('click', openProblemModal);
    if (el.problemModalClose) el.problemModalClose.addEventListener('click', closeProblemModal);
    if (el.btnProblemCloseAlt) el.btnProblemCloseAlt.addEventListener('click', closeProblemModal);
    if (el.problemModalBackdrop) {
      el.problemModalBackdrop.addEventListener('click', (e) => {
        if (e.target === el.problemModalBackdrop) closeProblemModal();
      });
    }

    if (el.btnProposalReview) {
      el.btnProposalReview.addEventListener('click', () => {
        if (pendingBannerStationId) {
          openStation(pendingBannerStationId, false);
        }
      });
    }

    if (el.btnAvatar) el.btnAvatar.addEventListener('click', openAvatarModal);
    if (el.avatarModalClose) el.avatarModalClose.addEventListener('click', closeAvatarModal);
    if (el.btnAvatarCancel) el.btnAvatarCancel.addEventListener('click', closeAvatarModal);
    if (el.avatarModalBackdrop) {
      el.avatarModalBackdrop.addEventListener('click', (e) => {
        if (e.target === el.avatarModalBackdrop) closeAvatarModal();
      });
    }
    if (el.btnAvatarSave) {
      el.btnAvatarSave.addEventListener('click', () => {
        if (state.avatarDraft) {
          updateProfile(state.avatarDraft.name, state.avatarDraft.avatar);
          showToast('Avatar y nombre actualizados.', 'success');
        }
        closeAvatarModal();
      });
    }

    if (el.roomPill) {
      el.roomPill.addEventListener('click', () => {
        el.teamPanel.classList.toggle('hidden');
        updateTeamUI();
      });
    }
    if (el.btnTeamClose) {
      el.btnTeamClose.addEventListener('click', () => el.teamPanel.classList.add('hidden'));
    }
    if (el.btnCopyLan) {
      el.btnCopyLan.addEventListener('click', async () => {
        const txt = el.teamLanUrl.textContent;
        try {
          await navigator.clipboard.writeText(txt);
          showToast('Enlace LAN copiado al portapapeles.', 'success');
        } catch {
          showToast(`Comparte esta URL: ${txt}`, 'success');
        }
      });
    }
    if (el.teamChatForm) {
      el.teamChatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const txt = (el.teamChatInput.value || '').trim();
        if (!txt) return;
        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendChat(txt);
          el.teamChatInput.value = '';
        }
      });
    }
    document.querySelectorAll('.quick-chip[data-quick-msg]').forEach((chip) => {
      chip.addEventListener('click', () => {
        if (state.mode === 'multi' && MP && MP.isConnected()) {
          MP.sendChat(chip.dataset.quickMsg);
        }
      });
    });

    if (el.btnReset) el.btnReset.addEventListener('click', resetExperience);
    if (el.modalClose) el.modalClose.addEventListener('click', closeModal);
    if (el.modalBackdrop) {
      el.modalBackdrop.addEventListener('click', (e) => {
        if (e.target === el.modalBackdrop) closeModal();
      });
    }
    if (el.btnTelemetry) {
      el.btnTelemetry.addEventListener('click', () => {
        el.telemetryPanel.classList.toggle('hidden');
        if (window.__ABP_TELEMETRY__) updateTelemetryUI(window.__ABP_TELEMETRY__);
      });
    }
    if (el.btnVR) {
      el.btnVR.addEventListener('click', () => {
        if (el.scene && typeof el.scene.enterVR === 'function') {
          try {
            el.scene.enterVR();
          } catch {
            showToast('WebXR requiere visor compatible o navegador con soporte XR.', 'error');
          }
        }
      });
    }
    if (el.dock) {
      el.dock.querySelectorAll('.station-btn[data-station]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.getAttribute('data-station'));
          if (id === 0) {
            closeModal();
            closeProblemModal();
            teleportToPreset(0, false);
          } else {
            openStation(id, false);
          }
        });
      });
    }

    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target && e.target.tagName) || '')) return;
      if (e.code === 'Escape') {
        closeModal();
        closeProblemModal();
        closeAvatarModal();
      } else if (e.code === 'KeyP') {
        if (state.problemModalOpen) closeProblemModal();
        else openProblemModal();
      } else if (e.code === 'Digit0') {
        closeModal();
        closeProblemModal();
        teleportToPreset(0, false);
      } else if (e.code.startsWith('Digit')) {
        const n = Number(e.code.replace('Digit', ''));
        if (n >= 1 && n <= 5) openStation(n, false);
      } else if (e.code === 'KeyE' && state.nearestStationId) {
        openStation(state.nearestStationId, true);
      }
    });

    setInterval(() => {
      if (!el.rig || !el.proximity || !state.started || state.currentStationId || state.problemModalOpen) {
        if (el.proximity) el.proximity.classList.add('hidden');
        return;
      }
      const p = el.rig.object3D.position;
      let nearest = null;
      let bestDist = 3.0;
      STATIONS.forEach((st) => {
        const d = Math.hypot(p.x - st.position.x, p.z - st.position.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = st;
        }
      });
      if (nearest) {
        state.nearestStationId = nearest.id;
        el.proximity.textContent = `Cerca de ${nearest.shortLabel} — Pulsa E o clic en el pedestal`;
        el.proximity.classList.remove('hidden');
      } else {
        state.nearestStationId = null;
        el.proximity.classList.add('hidden');
      }
    }, 350);

    window.addEventListener('error', (ev) => {
      if (window.__ABP_TELEMETRY__) {
        window.__ABP_TELEMETRY__.errors.push(ev.message || 'Error desconocido');
      }
    });
  }

  function applyQueryParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('fresh') === '1') {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
      state.unlockedUpTo = 1;
      state.completed = new Set();
      state.hologramState = 'faulty';
      state.readCards = new Set();
      state.appliedFixes = {};
      state.pendingProposals = {};
      state.timeline = [];
      state.susScore = null;
      state.finalScore = 0;
      state.draft.reflection = '';
      updateDockAndProgress();
    }
    if (params.get('mode') === 'multi') {
      setMode('multi');
    }
    if (params.get('autostart') === '1') {
      startExperience(true);
    }
    const viewParam = params.get('view');
    if (viewParam !== null) {
      const idx = Number(viewParam);
      if (!Number.isNaN(idx) && CAMERA_PRESETS[idx]) {
        startExperience(false);
        teleportToPreset(idx, true);
      }
    }
    const holoParam = params.get('hologram');
    if (holoParam === 'optimized') {
      state.appliedFixes = {
        fix1: { byName: 'Demo', color: '#059669', ts: '' },
        fix2: { byName: 'Demo', color: '#059669', ts: '' },
        fix3: { byName: 'Demo', color: '#059669', ts: '' }
      };
      state.completed.add(2);
      state.completed.add(4);
      updateHologramAndBoard();
    } else if (holoParam === 'diagnosed') {
      state.completed.add(2);
      updateHologramAndBoard();
    } else if (holoParam === 'partial') {
      state.completed.add(2);
      state.appliedFixes = {
        fix1: { byName: 'Demo', color: '#059669', ts: '' }
      };
      updateHologramAndBoard();
    }
    const stationParam = params.get('station');
    if (stationParam) {
      const id = Number(stationParam);
      if (id >= 1 && id <= 5) {
        startExperience(false);
        if (state.unlockedUpTo < id) state.unlockedUpTo = id;
        for (let i = 1; i < id; i++) state.completed.add(i);
        if (id === 5) {
          state.appliedFixes = {
            fix1: { byName: 'Demo', color: '#059669', ts: '' },
            fix2: { byName: 'Demo', color: '#059669', ts: '' },
            fix3: { byName: 'Demo', color: '#059669', ts: '' }
          };
        }
        updateDockAndProgress();
        openStation(id, true);
        if (params.get('instant') === '1') teleportToPreset(id, true);
      }
    }
    if (params.get('problem') === '1') {
      openProblemModal();
    }
    if (params.get('telemetry') === '1' && el.telemetryPanel) {
      el.telemetryPanel.classList.remove('hidden');
    }
  }

  window.ABPApp = {
    openStation,
    closeModal,
    openProblemModal,
    closeProblemModal,
    teleportToPreset,
    startExperience,
    resetExperience,
    exportTelemetryJSON,
    updateTelemetryUI,
    setMode,
    joinMultiplayer,
    updateProfile,
    refreshRoomsList,
    openAvatarModal,
    getState: () => {
      const m = getCurrentMetrics();
      return {
        started: state.started,
        mode: state.mode,
        profile: { name: state.profile.name, avatar: { ...state.profile.avatar } },
        room: state.roomState
          ? {
              id: state.roomState.id,
              name: state.roomState.name,
              userCount: state.roomState.userCount,
              maxUsers: state.roomState.maxUsers
            }
          : null,
        currentStationId: state.currentStationId,
        problemModalOpen: state.problemModalOpen,
        unlockedUpTo: state.unlockedUpTo,
        completed: Array.from(state.completed),
        appliedFixes: Object.keys(state.appliedFixes),
        pendingProposals: Object.keys(state.pendingProposals || {}),
        hologramState: m.stageLevel,
        liveMetrics: { latencyMs: m.latencyMs, errorRatePct: m.errorRatePct, cpuPct: m.cpuPct, sqlSecurity: m.sqlSecurity },
        readCards: Array.from(state.readCards),
        susScore: state.susScore,
        finalScore: state.finalScore
      };
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (window.__ABP_TELEMETRY__) {
      window.__ABP_TELEMETRY__.domContentLoadedMs = Math.round(performance.now());
    } else {
      window.__ABP_TELEMETRY__ = {
        domContentLoadedMs: Math.round(performance.now()),
        sceneLoadedMs: null,
        fpsCurrent: 0,
        fpsAvg: 0,
        fpsMin: 999,
        frameTimeMs: 0,
        drawCalls: 0,
        triangles: 0,
        geometries: 0,
        textures: 0,
        jsHeapMB: null,
        stationTimestamps: {},
        attempts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        errors: []
      };
    }
    cacheElements();
    loadProfile();
    loadState();

    if (MP) {
      welcomeCustomizer = buildCustomizerControls(
        {
          shirtContainer: el.shirtSwatches,
          skinContainer: el.skinSwatches,
          accContainer: el.accessoryPills,
          nameInput: el.playerNameInput,
          previewCanvas: el.avatarPreview
        },
        () => state.profile,
        saveProfile
      );
      welcomeCustomizer.refresh();

      modalCustomizer = buildCustomizerControls(
        {
          shirtContainer: el.modalShirtSwatches,
          skinContainer: el.modalSkinSwatches,
          accContainer: el.modalAccessoryPills,
          nameInput: el.modalPlayerName,
          previewCanvas: el.modalAvatarPreview
        },
        () => state.avatarDraft || state.profile
      );
    }

    bindEvents();
    updateDockAndProgress();

    const afterSceneReady = () => {
      if (window.__ABP_TELEMETRY__ && window.__ABP_TELEMETRY__.sceneLoadedMs === null) {
        window.__ABP_TELEMETRY__.sceneLoadedMs = Math.round(performance.now());
      }
      applyQueryParams();
    };
    if (el.scene && el.scene.hasLoaded) {
      afterSceneReady();
    } else if (el.scene) {
      el.scene.addEventListener('loaded', afterSceneReady, { once: true });
    }
  });
})();
