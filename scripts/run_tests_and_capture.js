'use strict';

/**
 * Suite automatizada de pruebas E2E, recolección de telemetría real
 * (Chrome y Edge, 3 viewports cada uno) y captura de evidencias PNG
 * usando Chrome DevTools Protocol (CDP) sin dependencias externas.
 *
 * Node 24+ provee globalThis.WebSocket nativamente.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const { spawn } = require('child_process');

const WORKSPACE = path.resolve(__dirname, '..');
const APP_DIR = path.join(WORKSPACE, 'aula-virtual-3d');
const EVIDENCE_DIR = path.join(WORKSPACE, 'evidencias');
const PORT = 18080;
const APP_URL = `http://127.0.0.1:${PORT}`;

const BROWSERS = [
  { id: 'chrome', name: 'Google Chrome', exe: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' },
  { id: 'edge', name: 'Microsoft Edge', exe: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }
];

const VIEWPORTS = [
  { id: 'desktop', label: 'Escritorio (1440×900)', width: 1440, height: 900, mobile: false },
  { id: 'laptop', label: 'Laptop (1280×720)', width: 1280, height: 720, mobile: false },
  { id: 'mobile', label: 'Móvil (390×844)', width: 390, height: 844, mobile: true }
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(5000, () => {
      req.destroy(new Error('HTTP timeout'));
    });
  });
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(url + '/index.html', (res) => {
          res.resume();
          if (res.statusCode === 200) resolve();
          else reject(new Error('Status ' + res.statusCode));
        });
        req.on('error', reject);
        req.setTimeout(2000, () => req.destroy(new Error('timeout')));
      });
      return;
    } catch {
      await sleep(250);
    }
  }
  throw new Error('El servidor HTTP local no respondió a tiempo en ' + url);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
    this.failedRequests = [];
  }

  async connect() {
    this.ws = new globalThis.WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timeout conectando WebSocket CDP')), 10000);
      this.ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      });
      this.ws.addEventListener('error', (ev) => {
        clearTimeout(timer);
        reject(new Error('Error WebSocket CDP: ' + (ev.message || 'desconocido')));
      });
    });

    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const det = msg.params && msg.params.exceptionDetails;
        this.pageErrors.push((det && det.text) || 'Excepción JS');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params && msg.params.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value || a.description || '').join(' ');
        this.consoleErrors.push(txt || 'console.error');
      } else if (msg.method === 'Network.loadingFailed') {
        this.failedRequests.push(msg.params && msg.params.errorText ? msg.params.errorText : 'loadingFailed');
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout CDP en ${method}`));
      }, 25000);
      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error('Error en eval: ' + (res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)));
    }
    return res.result ? res.result.value : undefined;
  }

  async screenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(res.data, 'base64');
    fs.writeFileSync(filePath, buf);
    return buf.length;
  }

  resetLogs() {
    this.consoleErrors = [];
    this.pageErrors = [];
    this.failedRequests = [];
  }

  close() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* noop */
      }
    }
  }
}

async function launchBrowser(browserExe, debugPort) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'abp-cdp-'));
  const args = [
    '--headless=new',
    '--remote-debugging-address=127.0.0.1',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-sync',
    '--disable-background-networking',
    '--window-size=1440,900',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader-webgl',
    'about:blank'
  ];

  const proc = spawn(browserExe, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (d) => (stderr += String(d)));

  const start = Date.now();
  while (Date.now() - start < 20000) {
    try {
      const version = await httpGetJson(`http://127.0.0.1:${debugPort}/json/version`);
      const targets = await httpGetJson(`http://127.0.0.1:${debugPort}/json/list`);
      const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
      if (pageTarget && pageTarget.webSocketDebuggerUrl) {
        return { proc, userDataDir, version, wsUrl: pageTarget.webSocketDebuggerUrl };
      }
    } catch {
      await sleep(300);
    }
  }
  proc.kill();
  throw new Error(`No se pudo iniciar CDP en puerto ${debugPort}. stderr: ${stderr.slice(0, 400)}`);
}

async function closeBrowser(handle) {
  if (!handle) return;
  try {
    handle.proc.kill('SIGTERM');
  } catch {
    /* noop */
  }
  await sleep(600);
  try {
    fs.rmSync(handle.userDataDir, { recursive: true, force: true });
  } catch {
    /* noop */
  }
}

async function waitForSceneReady(cdp, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ready = await cdp.eval(
      'Boolean(window.ABPApp && document.querySelector("a-scene") && document.querySelector("a-scene").hasLoaded && window.__ABP_TELEMETRY__ && window.__ABP_TELEMETRY__.sceneLoadedMs !== null)'
    );
    if (ready) return true;
    await sleep(300);
  }
  return false;
}

async function sampleCanvasNonBlank(cdp) {
  return await cdp.eval(`
    (() => {
      const scene = document.querySelector('a-scene');
      const c = scene && scene.canvas;
      if (!c || c.width === 0 || c.height === 0) return { ok: false, reason: 'canvas-missing' };
      const r = scene.renderer;
      if (r && r.render && scene.object3D && scene.camera) {
        r.render(scene.object3D, scene.camera);
      }
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (gl) {
        const w = c.width, h = c.height;
        const px = new Uint8Array(4);
        const samples = [];
        const colorSet = new Set();
        let sum = 0, nonZero = 0;
        const cols = 8, rows = 6;
        for (let ry = 0; ry < rows; ry++) {
          for (let rx = 0; rx < cols; rx++) {
            const x = Math.floor(((rx + 0.5) / cols) * w);
            const y = Math.floor(((ry + 0.5) / rows) * h);
            gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            const lum = px[0] + px[1] + px[2];
            sum += lum;
            if (lum > 15) nonZero++;
            colorSet.add((px[0] >> 4) + ',' + (px[1] >> 4) + ',' + (px[2] >> 4));
            samples.push(lum);
          }
        }
        const avgLum = Number((sum / (cols * rows * 3)).toFixed(2));
        return {
          ok: nonZero > 20 && colorSet.size >= 4 && avgLum > 15,
          width: w,
          height: h,
          avgLum,
          distinctBuckets: colorSet.size,
          method: 'readPixels'
        };
      }
      return { ok: false, reason: 'no-webgl-context' };
    })()
  `);
}

async function measureViewport(cdp, browser, vp) {
  cdp.resetLogs();
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: vp.width,
    height: vp.height,
    deviceScaleFactor: 1,
    mobile: vp.mobile
  });
  await cdp.send('Page.navigate', { url: `${APP_URL}/?autostart=1&view=0` });
  const ok = await waitForSceneReady(cdp, 25000);
  if (!ok) {
    throw new Error(`La escena no cargó en ${browser.name} ${vp.label}`);
  }
  // Permitir estabilización de FPS y métricas de renderer.info
  await sleep(3200);
  const canvasCheck = await sampleCanvasNonBlank(cdp);
  const telemetry = await cdp.eval('window.__ABP_TELEMETRY__');

  // Filtrar solo errores reales (ignorar favicon 404 si existiera, aunque no debería haber ninguno)
  const totalErrors = cdp.consoleErrors.length + cdp.pageErrors.length;
  return {
    browserId: browser.id,
    browserName: browser.name,
    viewportId: vp.id,
    viewportLabel: vp.label,
    width: vp.width,
    height: vp.height,
    mobile: vp.mobile,
    domContentLoadedMs: telemetry.domContentLoadedMs,
    sceneLoadedMs: telemetry.sceneLoadedMs,
    fpsAvg: telemetry.fpsAvg,
    fpsCurrent: telemetry.fpsCurrent,
    fpsMin: telemetry.fpsMin,
    frameTimeMs: telemetry.frameTimeMs,
    drawCalls: telemetry.drawCalls,
    triangles: telemetry.triangles,
    geometries: telemetry.geometries,
    textures: telemetry.textures,
    jsHeapMB: telemetry.jsHeapMB,
    canvasCheck,
    consoleErrors: totalErrors,
    errorDetails: [...cdp.consoleErrors, ...cdp.pageErrors],
    failedRequests: cdp.failedRequests.length
  };
}

async function runE2ETests(cdp) {
  const results = [];
  const push = (id, name, passed, evidence) => {
    results.push({ id, name, status: passed ? 'APROBADO' : 'FALLIDO', evidence });
    console.log(`  [${passed ? 'OK' : 'FAIL'}] ${id} — ${name}: ${evidence}`);
  };

  cdp.resetLogs();
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });
  await cdp.send('Page.navigate', { url: `${APP_URL}/?autostart=1&view=0` });
  const loaded = await waitForSceneReady(cdp, 25000);
  await sleep(1800);

  // TC-01: Carga inicial sin errores
  const errCount = cdp.consoleErrors.length + cdp.pageErrors.length + cdp.failedRequests.length;
  push('TC-01', 'Carga inicial sin errores ni recursos faltantes', loaded && errCount === 0, `sceneLoaded=${loaded}, errores=${errCount}`);

  // TC-02: Renderizado WebGL activo (canvas no negro)
  const cCheck = await sampleCanvasNonBlank(cdp);
  push(
    'TC-02',
    'Renderizado WebGL activo y escena visible',
    cCheck.ok,
    `canvas=${cCheck.width}x${cCheck.height}, avgLum=${cCheck.avgLum}, colores=${cCheck.distinctBuckets}`
  );

  // TC-03: Navegación / teletransporte por presets y cámara
  const tpOk = await cdp.eval(`
    (() => {
      window.ABPApp.resetExperience();
      window.ABPApp.teleportToPreset(1, true);
      const p1 = document.getElementById('student-rig').object3D.position;
      const dist1 = Math.hypot(p1.x - 0, p1.z - (-2.0));
      window.ABPApp.teleportToPreset(0, true);
      const p0 = document.getElementById('student-rig').object3D.position;
      const dist0 = Math.hypot(p0.x - 2.4, p0.z - 5.9);
      return { ok: dist1 < 0.05 && dist0 < 0.05, dist1: Number(dist1.toFixed(3)), dist0: Number(dist0.toFixed(3)) };
    })()
  `);
  push('TC-03', 'Navegación y teletransporte entre vistas', tpOk.ok, `distE1=${tpOk.dist1}m, distOverview=${tpOk.dist0}m`);

  // TC-04: Estación 1 — validación negativa y positiva
  const s1Res = await cdp.eval(`
    (() => {
      window.ABPApp.openStation(1, true);
      // Respuesta incorrecta primero
      document.querySelector('select[data-fact-id="f1"]').value = 'suposicion';
      document.querySelector('select[data-fact-id="f1"]').dispatchEvent(new Event('change'));
      document.querySelector('select[data-fact-id="f2"]').value = 'suposicion';
      document.querySelector('select[data-fact-id="f2"]').dispatchEvent(new Event('change'));
      document.querySelector('select[data-fact-id="f3"]').value = 'hecho';
      document.querySelector('select[data-fact-id="f3"]').dispatchEvent(new Event('change'));
      document.querySelector('select[data-fact-id="f4"]').value = 'suposicion';
      document.querySelector('select[data-fact-id="f4"]').dispatchEvent(new Event('change'));
      const optA = document.querySelector('input[name="e1-problem"][value="a"]');
      optA.checked = true; optA.dispatchEvent(new Event('change'));
      document.getElementById('btn-verify-s1').click();
      const blockedOnWrong = !window.ABPApp.getState().completed.includes(1);

      // Ahora respuesta correcta
      document.querySelector('select[data-fact-id="f1"]').value = 'hecho';
      document.querySelector('select[data-fact-id="f1"]').dispatchEvent(new Event('change'));
      const optB = document.querySelector('input[name="e1-problem"][value="b"]');
      optB.checked = true; optB.dispatchEvent(new Event('change'));
      document.getElementById('btn-verify-s1').click();
      const st = window.ABPApp.getState();
      return { blockedOnWrong, completed1: st.completed.includes(1), unlocked: st.unlockedUpTo };
    })()
  `);
  push(
    'TC-04',
    'Estación 1: retroalimentación negativa y desbloqueo de Estación 2',
    s1Res.blockedOnWrong && s1Res.completed1 && s1Res.unlocked === 2,
    `bloqueaError=${s1Res.blockedOnWrong}, E1=${s1Res.completed1}, unlockedUpTo=${s1Res.unlocked}`
  );

  // TC-05: Estación 2 — causas raíz y cambio holograma faulty -> diagnosed
  const s2Res = await cdp.eval(`
    (() => {
      window.ABPApp.openStation(2, true);
      ['h1', 'h3', 'h4'].forEach((id) => {
        const cb = document.querySelector('input[data-hyp-id="' + id + '"]');
        cb.checked = true; cb.dispatchEvent(new Event('change'));
      });
      document.getElementById('btn-verify-s2').click();
      const st = window.ABPApp.getState();
      return { completed2: st.completed.includes(2), hologram: st.hologramState, unlocked: st.unlockedUpTo };
    })()
  `);
  push(
    'TC-05',
    'Estación 2: diagnóstico y holograma en estado ámbar',
    s2Res.completed2 && s2Res.hologram === 'diagnosed',
    `E2=${s2Res.completed2}, hologram=${s2Res.hologram}`
  );

  // TC-06: Estación 3 — fichas técnicas y verificación conceptual
  const s3Res = await cdp.eval(`
    (() => {
      window.ABPApp.openStation(3, true);
      ['c1', 'c2', 'c3'].forEach((id) => {
        document.querySelector('button[data-read-btn="' + id + '"]').click();
      });
      const q2 = document.querySelector('input[name="e3-quiz"][value="q2"]');
      q2.checked = true; q2.dispatchEvent(new Event('change'));
      document.getElementById('btn-verify-s3').click();
      const st = window.ABPApp.getState();
      return { readCount: st.readCards.length, completed3: st.completed.includes(3), unlocked: st.unlockedUpTo };
    })()
  `);
  push(
    'TC-06',
    'Estación 3: consulta de fichas y verificación conceptual',
    s3Res.readCount === 3 && s3Res.completed3 && s3Res.unlocked === 4,
    `fichasLeidas=${s3Res.readCount}, E3=${s3Res.completed3}`
  );

  // TC-07: Estación 4 — aplicación progresiva de los 3 parches y caída de latencia 8400->2900->680->145
  const s4Res = await cdp.eval(`
    (() => {
      window.ABPApp.openStation(4, true);
      const sel = (name, val) => {
        const el = document.querySelector('input[name="' + name + '"][value="' + val + '"]');
        el.checked = true; el.dispatchEvent(new Event('change'));
      };
      const clickPatch = (id) => document.querySelector('button[data-apply-fix="' + id + '"]').click();
      const l0 = window.ABPApp.getState().liveMetrics.latencyMs;
      sel('fix-fix1', 'b'); clickPatch('fix1');
      const l1 = window.ABPApp.getState().liveMetrics.latencyMs;
      sel('fix-fix2', 'a'); clickPatch('fix2');
      const l2 = window.ABPApp.getState().liveMetrics.latencyMs;
      sel('fix-fix3', 'a'); clickPatch('fix3');
      const st = window.ABPApp.getState();
      return {
        completed4: st.completed.includes(4),
        hologram: st.hologramState,
        progression: [l0, l1, l2, st.liveMetrics.latencyMs],
        okSeq: l0 === 8400 && l1 === 2900 && l2 === 680 && st.liveMetrics.latencyMs === 145
      };
    })()
  `);
  push(
    'TC-07',
    'Estación 4: 3 parches progresivos y holograma verde óptimo',
    s4Res.completed4 && s4Res.hologram === 'optimized' && s4Res.okSeq,
    `E4=${s4Res.completed4}, hologram=${s4Res.hologram}, latencias=${s4Res.progression.join('->')}ms`
  );

  // TC-08: Estación 5 — reflexión + cálculo SUS + finalización ABP
  const s5Res = await cdp.eval(`
    (() => {
      window.ABPApp.openStation(5, true);
      const refl = document.getElementById('reflection-input');
      refl.value = 'Primero diagnosticar con logs reales, luego indexar consultas, liberar conexiones en finally y proteger lecturas con caché TTL.';
      refl.dispatchEvent(new Event('input'));
      const scores = [5, 2, 5, 1, 5, 1, 4, 2, 5, 1];
      scores.forEach((sc, idx) => {
        const sel = document.querySelector('select[data-sus-idx="' + idx + '"]');
        sel.value = String(sc);
        sel.dispatchEvent(new Event('change'));
      });
      document.getElementById('btn-finish-s5').click();
      const st = window.ABPApp.getState();
      return { completed5: st.completed.includes(5), finalScore: st.finalScore, susScore: st.susScore, total: st.completed.length };
    })()
  `);
  push(
    'TC-08',
    'Estación 5: métricas comparativas, reflexión y escala SUS',
    s5Res.completed5 && s5Res.total === 5 && s5Res.susScore === 92.5,
    `estaciones=${s5Res.total}/5, scoreABP=${s5Res.finalScore}, SUS=${s5Res.susScore}`
  );

  // TC-09: Exportación de telemetría JSON
  const expRes = await cdp.eval(`
    (() => {
      const payload = window.ABPApp.exportTelemetryJSON();
      return { ok: Boolean(payload && payload.completedStations.length === 5 && payload.hologramState === 'optimized' && payload.telemetry), completed: payload.completedStations.length, holo: payload.hologramState };
    })()
  `);
  push('TC-09', 'Exportación de telemetría JSON de sesión', expRes.ok, `estacionesExport=${expRes.completed}, hologram=${expRes.holo}`);

  // TC-10: Responsividad móvil (390×844) y controles HUD visibles
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true
  });
  await sleep(600);
  const mobRes = await cdp.eval(`
    (() => {
      window.ABPApp.closeModal();
      const dock = document.getElementById('hud-dock').getBoundingClientRect();
      const topbar = document.getElementById('progress-label').getBoundingClientRect();
      const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
      return { ok: !overflowX && dock.width <= 390 && topbar.width > 0, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, dockW: Math.round(dock.width) };
    })()
  `);
  push(
    'TC-10',
    'Adaptabilidad responsiva en móvil (390×844)',
    mobRes.ok,
    `scrollW=${mobRes.scrollW}px, innerW=${mobRes.innerW}px, dockW=${mobRes.dockW}px`
  );

  return results;
}

async function captureScreenshots(cdp) {
  const captures = [
    {
      file: 'fig2_vista_general_aula3d.png',
      url: `${APP_URL}/?fresh=1&autostart=1&view=0&hologram=faulty&telemetry=1`,
      vp: { width: 1440, height: 900, mobile: false },
      waitMs: 1800
    },
    {
      file: 'fig3_estacion1_problema.png',
      url: `${APP_URL}/?fresh=1&station=1&instant=1&hologram=faulty`,
      vp: { width: 1440, height: 900, mobile: false },
      waitMs: 1400
    },
    {
      file: 'fig4_estacion2_diagnostico.png',
      url: `${APP_URL}/?fresh=1&station=2&instant=1&hologram=faulty`,
      vp: { width: 1440, height: 900, mobile: false },
      waitMs: 1400
    },
    {
      file: 'fig5_estacion3_investigacion.png',
      url: `${APP_URL}/?fresh=1&station=3&instant=1&hologram=diagnosed`,
      vp: { width: 1440, height: 900, mobile: false },
      waitMs: 1400
    },
    {
      file: 'fig6_estacion4_resolucion.png',
      url: `${APP_URL}/?fresh=1&station=4&instant=1&hologram=optimized`,
      vp: { width: 1440, height: 900, mobile: false },
      waitMs: 1400
    },
    {
      file: 'fig7_estacion5_validacion.png',
      url: `${APP_URL}/?fresh=1&station=5&instant=1&hologram=optimized`,
      vp: { width: 1440, height: 900, mobile: false },
      waitMs: 1400
    },
    {
      file: 'anexo_vista_movil.png',
      url: `${APP_URL}/?fresh=1&autostart=1&view=0&hologram=optimized`,
      vp: { width: 390, height: 844, mobile: true },
      waitMs: 1500
    }
  ];

  const manifest = [];
  for (const cap of captures) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: cap.vp.width,
      height: cap.vp.height,
      deviceScaleFactor: 1,
      mobile: cap.vp.mobile
    });
    await cdp.send('Page.navigate', { url: cap.url });
    await waitForSceneReady(cdp, 25000);
    await sleep(cap.waitMs);
    const outPath = path.join(EVIDENCE_DIR, cap.file);
    const bytes = await cdp.screenshot(outPath);
    const check = await sampleCanvasNonBlank(cdp);
    console.log(`  [PNG] ${cap.file} (${Math.round(bytes / 1024)} KB, avgLum=${check.avgLum})`);
    manifest.push({ file: cap.file, bytes, canvasCheck: check, width: cap.vp.width, height: cap.vp.height });
  }
  return manifest;
}

async function main() {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

  console.log('Iniciando servidor estático local...');
  const serverProc = spawn(process.execPath, [path.join(APP_DIR, 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  serverProc.stdout.on('data', (d) => process.stdout.write('  [server] ' + d));
  serverProc.stderr.on('data', (d) => process.stderr.write('  [server-err] ' + d));

  const report = {
    executedAt: new Date().toISOString(),
    machine: {
      platform: os.platform(),
      release: os.release(),
      cpus: os.cpus()[0] ? os.cpus()[0].model : 'Desconocido',
      cpuCount: os.cpus().length,
      totalMemoryGB: Number((os.totalmem() / (1024 ** 3)).toFixed(1)),
      nodeVersion: process.version
    },
    browserVersions: {},
    performance: [],
    e2e: [],
    screenshots: []
  };

  try {
    await waitForServer(APP_URL, 15000);

    for (let bIdx = 0; bIdx < BROWSERS.length; bIdx++) {
      const browser = BROWSERS[bIdx];
      if (!fs.existsSync(browser.exe)) {
        console.log(`Navegador no encontrado: ${browser.exe}`);
        continue;
      }
      console.log(`\n=== Probando ${browser.name} ===`);
      const handle = await launchBrowser(browser.exe, 19322 + bIdx);
      report.browserVersions[browser.id] = handle.version.Browser || browser.name;
      console.log(`  Versión: ${report.browserVersions[browser.id]}`);

      const cdp = new CDPClient(handle.wsUrl);
      try {
        await cdp.connect();
        await cdp.send('Page.enable');
        await cdp.send('Runtime.enable');
        await cdp.send('Network.enable');

        for (const vp of VIEWPORTS) {
          const metrics = await measureViewport(cdp, browser, vp);
          report.performance.push(metrics);
          console.log(
            `  [${vp.label}] carga=${metrics.sceneLoadedMs}ms | FPS=${metrics.fpsAvg} | frame=${metrics.frameTimeMs}ms | draws=${metrics.drawCalls} | tris=${metrics.triangles} | err=${metrics.consoleErrors} | canvasOK=${metrics.canvasCheck.ok}`
          );
        }

        if (browser.id === 'chrome') {
          console.log('\n--- Ejecutando 10 casos E2E en Chrome ---');
          report.e2e = await runE2ETests(cdp);
          console.log('\n--- Capturando evidencias PNG ---');
          report.screenshots = await captureScreenshots(cdp);
        }
      } finally {
        cdp.close();
        await closeBrowser(handle);
      }
    }

    const jsonPath = path.join(EVIDENCE_DIR, 'resultados_pruebas.json');
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(`\nResultados guardados en ${jsonPath}`);

    const failedE2E = report.e2e.filter((t) => t.status !== 'APROBADO').length;
    const badCanvas = report.performance.filter((p) => !p.canvasCheck || !p.canvasCheck.ok).length;
    if (failedE2E > 0 || badCanvas > 0) {
      console.error(`ATENCIÓN: failedE2E=${failedE2E}, badCanvas=${badCanvas}`);
      process.exitCode = 1;
    } else {
      console.log('TODAS las pruebas E2E y verificaciones WebGL pasaron correctamente.');
    }
  } finally {
    serverProc.kill('SIGTERM');
    await sleep(400);
  }
}

main().catch((err) => {
  console.error('Error fatal en suite:', err);
  process.exit(1);
});
