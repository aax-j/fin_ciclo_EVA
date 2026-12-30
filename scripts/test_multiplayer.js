'use strict';

/**
 * Suite integral de verificación Colaborativa y Multiusuario LAN:
 * 1. Protocolo WebSocket: capacidad máx. 4/aula, room_full, borrador en vivo,
 *    co-validación obligatoria (bloqueo de auto-confirmación), límite de máx. 2
 *    parches por usuario en E4, chat del aula, presencia y contribuciones.
 * 2. Pruebas visuales reales en Google Chrome (2 pestañas simultáneas) y
 *    capturas PNG de la pizarra panorámica, panel Ver Problema, co-validación
 *    en vivo y Estación 5 con roles.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const assert = require('assert');
const { spawn } = require('child_process');

const WORKSPACE = path.resolve(__dirname, '..');
const APP_DIR = path.join(WORKSPACE, 'aula-virtual-3d');
const EVIDENCE_DIR = path.join(WORKSPACE, 'evidencias');
const PORT = 18090;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const WS_URL = `ws://127.0.0.1:${PORT}/ws`;
const CHROME_EXE = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (err) { reject(err); }
      });
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error('HTTP timeout')));
  });
}

async function waitForServer(url, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const data = await httpGetJson(url + '/api/rooms');
      if (data && data.maxUsersPerRoom === 4) return data;
    } catch {
      await sleep(250);
    }
  }
  throw new Error('Servidor multiusuario no respondió a tiempo');
}

function createWsClient() {
  return new Promise((resolve, reject) => {
    const ws = new globalThis.WebSocket(WS_URL);
    const queue = [];
    const waiters = [];

    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      const idx = waiters.findIndex((w) => w.pred(msg));
      if (idx >= 0) {
        const w = waiters.splice(idx, 1)[0];
        clearTimeout(w.timer);
        w.resolve(msg);
      } else {
        queue.push(msg);
      }
    });

    ws.addEventListener('open', () => {
      resolve({
        ws,
        send: (obj) => ws.send(JSON.stringify(obj)),
        waitFor: (pred, timeoutMs = 6000) => {
          const qi = queue.findIndex(pred);
          if (qi >= 0) return Promise.resolve(queue.splice(qi, 1)[0]);
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              const wi = waiters.findIndex((x) => x.resolve === res);
              if (wi >= 0) waiters.splice(wi, 1);
              rej(new Error('Timeout esperando mensaje WebSocket'));
            }, timeoutMs);
            waiters.push({ pred, resolve: res, reject: rej, timer });
          });
        },
        close: () => { try { ws.close(); } catch { /* noop */ } }
      });
    });

    ws.addEventListener('error', (err) => reject(err));
  });
}

async function runProtocolTests() {
  console.log('\n=== Pruebas de protocolo colaborativo y límite de 4 usuarios/aula ===');

  const init = await httpGetJson(`${BASE_URL}/api/rooms`);
  assert.strictEqual(init.maxUsersPerRoom, 4);

  const profiles = [
    { name: 'Gael', avatar: { shirt: '#1d63b8', skin: '#f1c27d', accessory: 'vr' } },
    { name: 'Olmer', avatar: { shirt: '#059669', skin: '#e0ac69', accessory: 'glasses' } },
    { name: 'Génesis', avatar: { shirt: '#7c3aed', skin: '#f8d5b8', accessory: 'headphones' } },
    { name: 'Allison', avatar: { shirt: '#dc2626', skin: '#c68642', accessory: 'cap' } },
    { name: 'Invitado5', avatar: { shirt: '#0891b2', skin: '#f1c27d', accessory: 'none' } }
  ];

  const clients = [];
  try {
    // 1. 4 usuarios llenan Aula 1 (4/4)
    for (let i = 0; i < 4; i++) {
      const c = await createWsClient();
      clients.push(c);
      c.send({ type: 'join', roomId: 'auto', ...profiles[i] });
      const j = await c.waitFor((m) => m.type === 'joined');
      assert.strictEqual(j.room.id, 'aula-1');
    }
    console.log('  [OK] Aula 1 llena (4/4)');

    // 2. 5.º usuario rechazado en Aula 1 -> room_full -> auto crea Aula 2
    const c5 = await createWsClient();
    clients.push(c5);
    c5.send({ type: 'join', roomId: 'aula-1', ...profiles[4] });
    const fullMsg = await c5.waitFor((m) => m.type === 'room_full');
    assert.strictEqual(fullMsg.roomId, 'aula-1');
    c5.send({ type: 'join', roomId: 'auto', ...profiles[4] });
    const j2 = await c5.waitFor((m) => m.type === 'joined');
    assert.strictEqual(j2.room.id, 'aula-2');
    console.log('  [OK] room_full verificado y Aula 2 creada automáticamente (1/4)');

    // 3. Borrador compartido en vivo + Presencia + Chat
    clients[0].send({ type: 'station_focus', focus: 'E1' });
    clients[0].send({ type: 'abp_draft_update', stationId: 1, field: 'fact', key: 'f1', value: 'hecho' });
    const draftSeen = await clients[1].waitFor(
      (m) => m.type === 'room_state' && m.room.abp.drafts[1].facts.f1 === 'hecho' && m.room.members[0].focus === 'E1'
    );
    assert.strictEqual(draftSeen.room.abp.draftAuthors['1.f1'].byName, 'Gael');
    clients[1].send({ type: 'room_chat', text: 'Reviso tu propuesta en E1!' });
    await clients[0].waitFor((m) => m.type === 'room_state' && m.room.abp.chat.some((c) => c.text.includes('Reviso')));
    console.log('  [OK] Borrador en vivo, presencia (focus) y chat sincronizados');

    // 4. Co-validación obligatoria en E1 (bloquea auto-confirmación)
    clients[0].send({ type: 'abp_propose_station', stationId: 1 });
    await clients[1].waitFor((m) => m.type === 'room_state' && Boolean(m.room.abp.pendingProposals[1]));
    clients[0].send({ type: 'abp_confirm_station', stationId: 1 });
    const selfBlock = await clients[0].waitFor((m) => m.type === 'collab_notice' && m.code === 'proposal_self_blocked');
    assert.strictEqual(selfBlock.code, 'proposal_self_blocked');
    clients[1].send({ type: 'abp_confirm_station', stationId: 1 });
    const e1Done = await clients[0].waitFor((m) => m.type === 'room_state' && m.room.abp.completed.includes(1));
    assert.strictEqual(e1Done.room.abp.stationAuthors[1].proposedBy, 'Gael');
    assert.strictEqual(e1Done.room.abp.stationAuthors[1].confirmedBy, 'Olmer');
    console.log('  [OK] Co-validación E1 aprobada (auto-confirmación bloqueada; Gael Autor + Olmer Revisor)');

    // 5. E2 y E3 co-validadas
    clients[1].send({ type: 'abp_propose_station', stationId: 2 });
    await clients[2].waitFor((m) => m.type === 'room_state' && Boolean(m.room.abp.pendingProposals[2]));
    clients[2].send({ type: 'abp_confirm_station', stationId: 2 });
    await clients[0].waitFor((m) => m.type === 'room_state' && m.room.abp.hologramState === 'diagnosed');

    clients[2].send({ type: 'abp_card_read', cardId: 'c1' });
    clients[2].send({ type: 'abp_propose_station', stationId: 3 });
    await clients[3].waitFor((m) => m.type === 'room_state' && Boolean(m.room.abp.pendingProposals[3]));
    clients[3].send({ type: 'abp_confirm_station', stationId: 3 });
    await clients[0].waitFor((m) => m.type === 'room_state' && m.room.abp.completed.includes(3));
    console.log('  [OK] Co-validación E2 y E3 completadas');

    // 6. E4: límite de máx. 2 parches por integrante con >=2 usuarios
    clients[0].send({ type: 'abp_apply_fix', fixId: 'fix1' });
    await clients[1].waitFor((m) => m.type === 'room_state' && Boolean(m.room.abp.appliedFixes.fix1) && m.room.abp.hologramState === 'partial');
    clients[0].send({ type: 'abp_apply_fix', fixId: 'fix2' });
    await clients[1].waitFor((m) => m.type === 'room_state' && Boolean(m.room.abp.appliedFixes.fix2));
    // Gael intenta aplicar el 3er parche solo -> collab_limit
    clients[0].send({ type: 'abp_apply_fix', fixId: 'fix3' });
    const lim = await clients[0].waitFor((m) => m.type === 'collab_notice' && m.code === 'collab_limit');
    assert.strictEqual(lim.code, 'collab_limit');
    // Allison aplica el 3er parche -> holograma optimized y E4 completada
    clients[3].send({ type: 'abp_apply_fix', fixId: 'fix3' });
    const opt = await clients[0].waitFor((m) => m.type === 'room_state' && m.room.abp.hologramState === 'optimized' && m.room.abp.completed.includes(4));
    assert.strictEqual(opt.room.abp.completed.includes(4), true);
    console.log('  [OK] E4 progresiva y colaborativa (collab_limit al 3.er parche; Allison completó Redis)');

    // 7. Verificar aislamiento Aula 1 vs Aula 2
    const roomsNow = await httpGetJson(`${BASE_URL}/api/rooms`);
    assert.strictEqual(roomsNow.rooms.find((r) => r.id === 'aula-1').completedCount, 4);
    assert.strictEqual(roomsNow.rooms.find((r) => r.id === 'aula-2').completedCount, 0);
    console.log('  [OK] Aislamiento verificado: Aula 1 (4/5 est.) vs. Aula 2 (0/5 est.)');
  } finally {
    clients.forEach((c) => c.close());
    await sleep(300);
  }
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.errors = [];
  }

  async connect() {
    this.ws = new globalThis.WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Timeout WS CDP')), 10000);
      this.ws.addEventListener('open', () => { clearTimeout(t); resolve(); });
      this.ws.addEventListener('error', (e) => { clearTimeout(t); reject(e); });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push((msg.params && msg.params.exceptionDetails && msg.params.exceptionDetails.text) || 'JS exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params && msg.params.type === 'error') {
        this.errors.push((msg.params.args || []).map((a) => a.value || a.description || '').join(' '));
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error(`Timeout CDP ${method}`)); }, 20000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(t); resolve(v); },
        reject: (e) => { clearTimeout(t); reject(e); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      throw new Error('eval error: ' + (res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)));
    }
    return res.result ? res.result.value : undefined;
  }

  async screenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(res.data, 'base64');
    fs.writeFileSync(filePath, buf);
    return buf.length;
  }

  close() { try { this.ws.close(); } catch { /* noop */ } }
}

async function runVisualChromeTest() {
  console.log('\n=== Pruebas visuales reales en Google Chrome ===');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'abp-collab-'));
  const debugPort = 19455;
  const proc = spawn(CHROME_EXE, [
    '--headless=new',
    '--remote-debugging-address=127.0.0.1',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--window-size=1440,900',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader-webgl',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let cdp1, cdp2;
  try {
    let target1;
    const start = Date.now();
    while (Date.now() - start < 15000) {
      try {
        const list = await httpGetJson(`http://127.0.0.1:${debugPort}/json/list`);
        target1 = list.find((t) => t.type === 'page');
        if (target1 && target1.webSocketDebuggerUrl) break;
      } catch {
        await sleep(300);
      }
    }
    if (!target1) throw new Error('Chrome CDP no respondió');

    const target2 = await new Promise((resolve, reject) => {
      const req = http.request(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' }, (res) => {
        let d = '';
        res.on('data', (c) => (d += c));
        res.on('end', () => resolve(JSON.parse(d)));
      });
      req.on('error', reject);
      req.end();
    });

    cdp1 = new CDPClient(target1.webSocketDebuggerUrl);
    cdp2 = new CDPClient(target2.webSocketDebuggerUrl);
    await cdp1.connect();
    await cdp2.connect();
    await cdp1.send('Page.enable');
    await cdp1.send('Runtime.enable');
    await cdp2.send('Page.enable');
    await cdp2.send('Runtime.enable');

    const waitReady = async (cdp) => {
      const t0 = Date.now();
      while (Date.now() - t0 < 20000) {
        const ok = await cdp.eval('Boolean(window.ABPApp && document.querySelector("a-scene") && document.querySelector("a-scene").hasLoaded)');
        if (ok) return;
        await sleep(300);
      }
      throw new Error('Escena no cargó en pestaña Chrome');
    };

    // 1. Verificar nombre obligatorio en Monousuario (sin bloqueo cuando ?autostart=1)
    await cdp1.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp1.send('Page.navigate', { url: `${BASE_URL}/?fresh=1` });
    await waitReady(cdp1);
    const blockedEmptyName = await cdp1.eval(`
      (() => {
        const inp = document.getElementById('player-name-input');
        inp.value = '';
        inp.dispatchEvent(new Event('input'));
        document.getElementById('btn-start').click();
        return !window.ABPApp.getState().started && !document.getElementById('welcome-error').classList.contains('hidden');
      })()
    `);
    assert.strictEqual(blockedEmptyName, true, 'Debía bloquear ingreso sin nombre en Monousuario');
    console.log('  [OK] Nombre obligatorio verificado en pantalla inicial (avatar opcional)');

    // 2. Captura de pizarra panorámica sin obstrucciones + holograma con etiquetas en podio
    await cdp1.send('Page.navigate', { url: `${BASE_URL}/?fresh=1&autostart=1&view=0` });
    await waitReady(cdp1);
    await sleep(1500);
    await cdp1.screenshot(path.join(EVIDENCE_DIR, 'vista_problema_general_3d.png'));
    console.log('  [PNG] vista_problema_general_3d.png capturado');

    // 3. Captura panel "Ver Problema" con 2 parches aplicados progresivamente
    await cdp1.send('Page.navigate', { url: `${BASE_URL}/?fresh=1&station=4&instant=1` });
    await waitReady(cdp1);
    await cdp1.eval(`
      (() => {
        const setOpt = (n, v) => { const e = document.querySelector('input[name="' + n + '"][value="' + v + '"]'); e.checked = true; e.dispatchEvent(new Event('change')); };
        setOpt('fix-fix1', 'b'); document.querySelector('button[data-apply-fix="fix1"]').click();
        setOpt('fix-fix2', 'a'); document.querySelector('button[data-apply-fix="fix2"]').click();
        window.ABPApp.closeModal();
        window.ABPApp.openProblemModal();
      })()
    `);
    await sleep(600);
    await cdp1.screenshot(path.join(EVIDENCE_DIR, 'panel_ver_problema_progreso.png'));
    console.log('  [PNG] panel_ver_problema_progreso.png capturado');

    // 4. Escenario colaborativo en vivo con 2 pestañas de Chrome
    await cdp1.send('Page.navigate', { url: `${BASE_URL}/?fresh=1&mode=multi` });
    await waitReady(cdp1);
    await cdp1.eval(`window.ABPApp.joinMultiplayer({ name: 'Gael Rivera', avatar: { shirt: '#1d63b8', skin: '#f1c27d', accessory: 'vr' }, roomId: 'new' })`);
    const roomId = await cdp1.eval('window.ABPApp.getState().room.id');

    await cdp2.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp2.send('Page.navigate', { url: `${BASE_URL}/?fresh=1&mode=multi` });
    await waitReady(cdp2);
    await cdp2.eval(`window.ABPApp.joinMultiplayer({ name: 'Allison Jaramillo', avatar: { shirt: '#dc2626', skin: '#f8d5b8', accessory: 'headphones' }, roomId: '${roomId}' })`);
    await sleep(600);

    // Ubicar avatares frente a frente cerca del centro
    await cdp1.eval(`document.getElementById('student-rig').components['student-rig'].teleportTo({ x: 0.7, y: 1.65, z: 2.0 }, { x: -0.9, y: 1.35, z: 4.5 }, true)`);
    await cdp2.eval(`document.getElementById('student-rig').components['student-rig'].teleportTo({ x: -0.9, y: 1.65, z: 4.5 }, { x: 0.7, y: 1.35, z: 2.0 }, true)`);
    await sleep(600);

    // Gael propone E1 y manda mensaje de chat -> Allison ve banner verde, chat y avatar
    await cdp1.eval(`
      (() => {
        window.ABPMultiplayer.sendDraftUpdate({ stationId: 1, field: 'fact', key: 'f1', value: 'hecho' });
        window.ABPMultiplayer.sendDraftUpdate({ stationId: 1, field: 'problemOption', value: 'b' });
        window.ABPMultiplayer.sendProposeStation(1);
        window.ABPMultiplayer.sendChat('Propuse E1, por favor revísala y confirma!');
      })()
    `);
    await sleep(900);
    await cdp2.eval(`document.getElementById('team-panel').classList.remove('hidden')`);
    await sleep(400);
    await cdp2.screenshot(path.join(EVIDENCE_DIR, 'multi_colaboracion_pendiente.png'));
    console.log('  [PNG] multi_colaboracion_pendiente.png capturado');

    // Allison confirma E1, ambos avanzan con roles distintos hasta E5
    await cdp2.eval(`window.ABPMultiplayer.sendConfirmStation(1)`);
    await sleep(250);
    await cdp2.eval(`window.ABPMultiplayer.sendProposeStation(2)`);
    await sleep(250);
    await cdp1.eval(`window.ABPMultiplayer.sendConfirmStation(2)`);
    await sleep(250);
    await cdp1.eval(`window.ABPMultiplayer.sendCardRead('c1'); window.ABPMultiplayer.sendCardRead('c2'); window.ABPMultiplayer.sendCardRead('c3'); window.ABPMultiplayer.sendProposeStation(3);`);
    await sleep(250);
    await cdp2.eval(`window.ABPMultiplayer.sendConfirmStation(3)`);
    await sleep(250);
    await cdp1.eval(`window.ABPMultiplayer.sendApplyFix('fix1'); window.ABPMultiplayer.sendApplyFix('fix2');`);
    await sleep(250);
    await cdp2.eval(`window.ABPMultiplayer.sendApplyFix('fix3');`);
    await sleep(300);
    await cdp1.eval(`window.ABPMultiplayer.sendStationComplete({ stationId: 5, reflection: 'Ver los cambios en vivo del holograma aclara cada parche.', susScore: 95 });`);
    await cdp2.eval(`window.ABPMultiplayer.sendStationComplete({ stationId: 5, reflection: 'Co-validar E1 y E2 nos obligó a revisar evidencias juntos.', susScore: 92.5 });`);
    await sleep(500);
    await cdp2.eval(`document.getElementById('team-panel').classList.add('hidden'); window.ABPApp.openStation(5, true);`);
    await sleep(600);
    await cdp2.screenshot(path.join(EVIDENCE_DIR, 'multi_estacion5_contribuciones.png'));
    console.log('  [PNG] multi_estacion5_contribuciones.png capturado');

    assert.strictEqual(cdp1.errors.length, 0, 'Errores consola Chrome 1: ' + cdp1.errors.join('; '));
    assert.strictEqual(cdp2.errors.length, 0, 'Errores consola Chrome 2: ' + cdp2.errors.join('; '));
    console.log('  [OK] 0 errores de consola en ambas pestañas de Chrome');
  } finally {
    if (cdp1) cdp1.close();
    if (cdp2) cdp2.close();
    proc.kill('SIGTERM');
    await sleep(500);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* noop */ }
  }
}

async function main() {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const serverProc = spawn(process.execPath, [path.join(APP_DIR, 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  serverProc.stdout.on('data', (d) => process.stdout.write('  [server] ' + d));
  serverProc.stderr.on('data', (d) => process.stderr.write('  [server-err] ' + d));

  try {
    await waitForServer(BASE_URL);
    await runProtocolTests();
    await runVisualChromeTest();
    console.log('\nTODAS las pruebas colaborativas y capturas reales completaron con éxito.');
  } finally {
    serverProc.kill('SIGTERM');
    await sleep(400);
  }
}

main().catch((err) => {
  console.error('FALLO en suite colaborativa:', err);
  process.exit(1);
});
