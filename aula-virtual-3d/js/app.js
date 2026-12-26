(function () {
  'use strict';

  const { ABP_CASE, STATIONS, CAMERA_PRESETS } = window.ABP_DATA;

  const STORAGE_KEY = 'abp_aula3d_state_v1';

  const state = {
    started: false,
    currentStationId: null,
    unlockedUpTo: 1,
    completed: new Set(),
    hologramState: 'faulty', // faulty | diagnosed | optimized
    readCards: new Set(),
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

  function cacheElements() {
    el.welcome = document.getElementById('welcome-overlay');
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
  }

  function showToast(msg, type) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.className = 'toast' + (type ? ' ' + type : '');
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 3400);
  }

  function saveState() {
    try {
      const payload = {
        unlockedUpTo: state.unlockedUpTo,
        completed: Array.from(state.completed),
        hologramState: state.hologramState,
        readCards: Array.from(state.readCards),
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
        state.susScore = saved.susScore ?? null;
        state.finalScore = saved.finalScore || 0;
        state.draft.reflection = saved.reflection || '';
      }
    } catch {
      /* ignorar estado corrupto */
    }
  }

  function updateHologramVisual() {
    if (el.hologram) {
      el.hologram.setAttribute('architecture-hologram', 'state', state.hologramState);
    }
    if (el.holoPill) {
      el.holoPill.className = 'holo-pill ' + state.hologramState;
      const labels = {
        faulty: 'Sistema: CRÍTICO (8 400 ms)',
        diagnosed: 'Sistema: DIAGNOSTICADO',
        optimized: 'Sistema: ÓPTIMO (145 ms)'
      };
      el.holoPill.textContent = labels[state.hologramState] || labels.faulty;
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
    updateHologramVisual();
  }

  function computeFinalScore() {
    const tel = window.__ABP_TELEMETRY__;
    const totalAttempts = [1, 2, 3, 4].reduce((acc, id) => acc + ((tel && tel.attempts[id]) || 1), 0);
    const extraErrors = Math.max(0, totalAttempts - 4);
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

  function markStationCompleted(stationId) {
    state.completed.add(stationId);
    if (stationId < STATIONS.length && state.unlockedUpTo < stationId + 1) {
      state.unlockedUpTo = stationId + 1;
    }
    if (window.__ABP_TELEMETRY__) {
      window.__ABP_TELEMETRY__.stationTimestamps[stationId] = Math.round(performance.now());
    }
    if (stationId === 2 && state.hologramState === 'faulty') {
      state.hologramState = 'diagnosed';
    }
    if (stationId === 4) {
      state.hologramState = 'optimized';
    }
    if (stationId === 5) {
      state.finishedAt = new Date().toISOString();
      computeFinalScore();
    }
    updateDockAndProgress();
    saveState();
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

  /* ------------------------------------------------------------------ */
  /* Renderizado de contenido interactivo por estación                   */
  /* ------------------------------------------------------------------ */
  function renderStation1(st) {
    let html = `<div class="context-box"><strong>Escenario:</strong> ${st.scenarioText}</div>`;
    html += `<div class="modal-section-title">A. Clasifica cada enunciado (hecho vs. suposición)</div>`;
    st.facts.forEach((f) => {
      const val = state.draft.facts[f.id] || '';
      html += `
        <div class="fact-row">
          <span>${f.text}</span>
          <select data-fact-id="${f.id}" aria-label="Clasificar enunciado ${f.id}">
            <option value="">Seleccionar...</option>
            <option value="hecho" ${val === 'hecho' ? 'selected' : ''}>Hecho verificado</option>
            <option value="suposicion" ${val === 'suposicion' ? 'selected' : ''}>Suposición</option>
          </select>
        </div>`;
    });
    html += `<div class="modal-section-title">B. ${st.problemQuestion}</div><div class="option-list">`;
    st.problemOptions.forEach((opt) => {
      const checked = state.draft.problemOption === opt.id ? 'checked' : '';
      html += `
        <label class="option-item">
          <input type="radio" name="e1-problem" value="${opt.id}" ${checked} />
          <span>${opt.label}</span>
        </label>`;
    });
    html += `</div>`;
    el.modalBody.innerHTML = html;

    el.modalBody.querySelectorAll('select[data-fact-id]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        state.draft.facts[e.target.getAttribute('data-fact-id')] = e.target.value;
      });
    });
    el.modalBody.querySelectorAll('input[name="e1-problem"]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        state.draft.problemOption = e.target.value;
      });
    });

    el.modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary" id="btn-modal-close-alt">Explorar aula</button>
      <button type="button" class="btn btn-primary" id="btn-verify-s1">Validar planteamiento</button>
    `;
    document.getElementById('btn-modal-close-alt').onclick = closeModal;
    document.getElementById('btn-verify-s1').onclick = () => {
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
      markStationCompleted(1);
      showFeedbackInModal(
        '¡Correcto! Separaste hechos observables de suposiciones y delimitaste el problema. Se desbloqueó la Estación 2 (Diagnóstico).',
        'success'
      );
      showToast('Estación 1 completada. Avanza a la Estación 2.', 'success');
    };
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
          <span>${h.label}</span>
        </label>`;
    });
    html += `</div>`;
    el.modalBody.innerHTML = html;

    el.modalBody.querySelectorAll('input[data-hyp-id]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-hyp-id');
        if (e.target.checked) state.draft.hypotheses.add(id);
        else state.draft.hypotheses.delete(id);
      });
    });

    el.modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary" id="btn-modal-close-alt">Cerrar</button>
      <button type="button" class="btn btn-primary" id="btn-verify-s2">Confirmar causas raíz</button>
    `;
    document.getElementById('btn-modal-close-alt').onclick = closeModal;
    document.getElementById('btn-verify-s2').onclick = () => {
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
      markStationCompleted(2);
      showFeedbackInModal(
        '¡Diagnóstico confirmado! Observa el holograma central: pasó de rojo crítico a ámbar (diagnosticado). Se desbloqueó la Estación 3.',
        'success'
      );
      showToast('Holograma actualizado a DIAGNOSTICADO.', 'success');
    };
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

    html += `<div class="modal-section-title">${st.quizQuestion}</div><div class="option-list">`;
    st.quizOptions.forEach((o) => {
      const checked = state.draft.quizOption === o.id ? 'checked' : '';
      html += `
        <label class="option-item">
          <input type="radio" name="e3-quiz" value="${o.id}" ${checked} />
          <span>${o.label}</span>
        </label>`;
    });
    html += `</div>`;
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
      });
    });

    el.modalBody.querySelectorAll('input[name="e3-quiz"]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        state.draft.quizOption = e.target.value;
      });
    });

    el.modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary" id="btn-modal-close-alt">Cerrar</button>
      <button type="button" class="btn btn-primary" id="btn-verify-s3">Comprobar aprendizaje</button>
    `;
    document.getElementById('btn-modal-close-alt').onclick = closeModal;
    document.getElementById('btn-verify-s3').onclick = () => {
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
      markStationCompleted(3);
      showFeedbackInModal(
        '¡Verificación aprobada! Ya cuentas con los fundamentos para aplicar las correcciones en la Estación 4.',
        'success'
      );
      showToast('Estación 3 completada. Dirígete al laboratorio (Estación 4).', 'success');
    };
  }

  function renderStation4(st) {
    let html = `<p>Selecciona la corrección adecuada en cada componente. Al validar las tres medidas, el holograma central reflejará la arquitectura optimizada en tiempo real.</p>`;
    st.fixes.forEach((fx) => {
      html += `
        <div class="code-fix-group">
          <h4>${fx.title}</h4>
          <div class="code-snippet">Actual: ${fx.currentCode}</div>
          <div class="option-list">`;
      fx.options.forEach((opt) => {
        const checked = state.draft.fixes[fx.id] === opt.id ? 'checked' : '';
        html += `
          <label class="option-item">
            <input type="radio" name="fix-${fx.id}" value="${opt.id}" ${checked} />
            <span style="font-family:Consolas,monospace;font-size:11.6px;white-space:pre-wrap;">${opt.label}</span>
          </label>`;
      });
      html += `</div></div>`;
    });
    el.modalBody.innerHTML = html;

    st.fixes.forEach((fx) => {
      el.modalBody.querySelectorAll(`input[name="fix-${fx.id}"]`).forEach((inp) => {
        inp.addEventListener('change', (e) => {
          state.draft.fixes[fx.id] = e.target.value;
        });
      });
    });

    el.modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary" id="btn-modal-close-alt">Ver holograma</button>
      <button type="button" class="btn btn-success" id="btn-verify-s4">Aplicar cambios a la arquitectura</button>
    `;
    document.getElementById('btn-modal-close-alt').onclick = closeModal;
    document.getElementById('btn-verify-s4').onclick = () => {
      recordAttempt(4);
      const missing = st.fixes.filter((fx) => !state.draft.fixes[fx.id]);
      if (missing.length > 0) {
        showFeedbackInModal('Elige una corrección para cada uno de los 3 bloques técnicos antes de desplegar.', 'error');
        return;
      }
      const wrong = st.fixes.filter((fx) => {
        const opt = fx.options.find((o) => o.id === state.draft.fixes[fx.id]);
        return !opt || !opt.correct;
      });
      if (wrong.length > 0) {
        showFeedbackInModal(`Aún hay ${wrong.length} decisión(es) que no resuelven el incidente bajo alta concurrencia. Revisa indexación, bloque finally y caché TTL.`, 'error');
        return;
      }
      markStationCompleted(4);
      showFeedbackInModal(
        '¡Despliegue exitoso! El holograma 3D central activó el nodo Redis y pasó a verde estable (145 ms, CPU 24%). Avanza a la Estación 5.',
        'success'
      );
      showToast('Arquitectura OPTIMIZADA en tiempo real.', 'success');
    };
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

      <div class="summary-strip">
        <div class="summary-box">Estaciones completadas <strong>${state.completed.size} / 5</strong></div>
        <div class="summary-box">Puntaje de desempeño ABP <strong id="final-score-text">${score} / 100</strong></div>
      </div>

      <div class="modal-section-title">${st.reflectionPrompt}</div>
      <textarea id="reflection-input" rows="3" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-family:inherit;font-size:12.8px;" placeholder="${st.reflectionPlaceholder}">${state.draft.reflection || ''}</textarea>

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
      if ((state.draft.reflection || '').trim().length < 15) {
        showFeedbackInModal('Escribe una reflexión breve (mínimo 15 caracteres) antes de finalizar el ciclo ABP.', 'error');
        return;
      }
      state.susScore = computeSusScore();
      markStationCompleted(5);
      const finalEl = document.getElementById('final-score-text');
      if (finalEl) finalEl.textContent = state.finalScore + ' / 100';
      showFeedbackInModal(
        `¡Ciclo ABP completado! Puntaje de desempeño: ${state.finalScore}/100.` +
          (state.susScore !== null ? ` Puntaje SUS registrado: ${state.susScore}/100.` : '') +
          ' Puedes exportar la telemetría de tu sesión en JSON.',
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
  }

  function buildTelemetryExport() {
    return {
      caseId: ABP_CASE.id,
      group: ABP_CASE.group,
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
  }

  function resetExperience() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* noop */
    }
    state.unlockedUpTo = 1;
    state.completed = new Set();
    state.hologramState = 'faulty';
    state.readCards = new Set();
    state.draft = { facts: {}, problemOption: null, hypotheses: new Set(), quizOption: null, fixes: {}, reflection: '', sus: {} };
    state.susScore = null;
    state.finalScore = 0;
    state.finishedAt = null;
    if (window.__ABP_TELEMETRY__) {
      window.__ABP_TELEMETRY__.attempts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      window.__ABP_TELEMETRY__.stationTimestamps = {};
    }
    closeModal();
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
    if (el.btnStart) el.btnStart.addEventListener('click', () => startExperience(true));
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
            teleportToPreset(0, false);
          } else {
            openStation(id, false);
          }
        });
      });
    }

    // Atajos de teclado: 0 = vista general, 1-5 = estaciones, E = abrir estación cercana, Esc = cerrar modal
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target && e.target.tagName) || '')) return;
      if (e.code === 'Escape') {
        closeModal();
      } else if (e.code === 'Digit0') {
        closeModal();
        teleportToPreset(0, false);
      } else if (e.code.startsWith('Digit')) {
        const n = Number(e.code.replace('Digit', ''));
        if (n >= 1 && n <= 5) openStation(n, false);
      } else if (e.code === 'KeyE' && state.nearestStationId) {
        openStation(state.nearestStationId, true);
      }
    });

    // Comprobar proximidad a estaciones para mostrar ayuda contextual
    setInterval(() => {
      if (!el.rig || !el.proximity || !state.started || state.currentStationId) {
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

    // Capturar errores runtime en telemetría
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
      state.susScore = null;
      state.finalScore = 0;
      state.draft.reflection = '';
      updateDockAndProgress();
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
    if (holoParam && ['faulty', 'diagnosed', 'optimized'].includes(holoParam)) {
      state.hologramState = holoParam;
      updateHologramVisual();
    }
    const stationParam = params.get('station');
    if (stationParam) {
      const id = Number(stationParam);
      if (id >= 1 && id <= 5) {
        startExperience(false);
        if (state.unlockedUpTo < id) state.unlockedUpTo = id;
        for (let i = 1; i < id; i++) state.completed.add(i);
        if (id >= 3 && state.hologramState === 'faulty') state.hologramState = 'diagnosed';
        if (id === 5) state.hologramState = 'optimized';
        updateDockAndProgress();
        openStation(id, true);
        if (params.get('instant') === '1') teleportToPreset(id, true);
      }
    }
    if (params.get('telemetry') === '1' && el.telemetryPanel) {
      el.telemetryPanel.classList.remove('hidden');
    }
  }

  // API pública para interacción desde la escena y pruebas automatizadas E2E
  window.ABPApp = {
    openStation,
    closeModal,
    teleportToPreset,
    startExperience,
    resetExperience,
    exportTelemetryJSON,
    updateTelemetryUI,
    getState: () => ({
      started: state.started,
      currentStationId: state.currentStationId,
      unlockedUpTo: state.unlockedUpTo,
      completed: Array.from(state.completed),
      hologramState: state.hologramState,
      readCards: Array.from(state.readCards),
      susScore: state.susScore,
      finalScore: state.finalScore
    })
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
    loadState();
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
