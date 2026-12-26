(function () {
  'use strict';

  const THREE = AFRAME.THREE;

  /* ------------------------------------------------------------------ */
  /* Utilidades de texturas procedurales con CanvasTexture               */
  /* ------------------------------------------------------------------ */

  function createTileTexture(base, line, repeatX, repeatY) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Variación sutil de loseta
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const shade = (x + y) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.03)';
        ctx.fillStyle = shade;
        ctx.fillRect(x * 128, y * 128, 128, 128);
      }
    }

    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createWoodSlatTexture(repeatX) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#3b2f24';
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? '#a47551' : '#966844';
      ctx.fillRect(x + 3, 0, 25, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 5, 0, 4, 256);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createWindowSkyTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#1e4e8c');
    sky.addColorStop(0.55, '#6aa9e2');
    sky.addColorStop(1, '#dcebf7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Silueta estilizada del Chimborazo y cordillera andina (Riobamba)
    ctx.fillStyle = '#4f6d8a';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(0, 360);
    ctx.lineTo(140, 290);
    ctx.lineTo(290, 340);
    ctx.lineTo(490, 215);
    ctx.lineTo(540, 200);
    ctx.lineTo(585, 212);
    ctx.lineTo(760, 320);
    ctx.lineTo(900, 270);
    ctx.lineTo(1024, 340);
    ctx.lineTo(1024, 512);
    ctx.closePath();
    ctx.fill();

    // Nieve en la cumbre
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(490, 215);
    ctx.lineTo(540, 200);
    ctx.lineTo(585, 212);
    ctx.lineTo(625, 260);
    ctx.lineTo(568, 250);
    ctx.lineTo(540, 272);
    ctx.lineTo(505, 250);
    ctx.lineTo(458, 265);
    ctx.closePath();
    ctx.fill();

    // Marcos de aluminio del ventanal
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 1024, 512);
    ctx.beginPath();
    ctx.moveTo(256, 0); ctx.lineTo(256, 512);
    ctx.moveTo(512, 0); ctx.lineTo(512, 512);
    ctx.moveTo(768, 0); ctx.lineTo(768, 512);
    ctx.moveTo(0, 340); ctx.lineTo(1024, 340);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createRackFrontTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 512);

    for (let y = 16; y < 490; y += 36) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(14, y, 228, 28);
      ctx.fillStyle = '#334155';
      for (let x = 24; x < 170; x += 12) {
        ctx.fillRect(x, y + 7, 8, 14);
      }
      ctx.fillStyle = y % 72 === 16 ? '#22c55e' : (y === 160 ? '#ef4444' : '#38bdf8');
      ctx.beginPath();
      ctx.arc(204, y + 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(222, y + 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text || '').split(' ');
    let line = '';
    let curY = y;
    for (let n = 0; n < words.length; n++) {
      const testLine = line ? line + ' ' + words[n] : words[n];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[n];
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
    return curY;
  }

  /* ------------------------------------------------------------------ */
  /* Componente canvas-board: pizarras y cartelería nítida en español    */
  /* ------------------------------------------------------------------ */
  AFRAME.registerComponent('canvas-board', {
    schema: {
      width: { type: 'number', default: 3.4 },
      height: { type: 'number', default: 1.9 },
      title: { type: 'string', default: '' },
      subtitle: { type: 'string', default: '' },
      body: { type: 'string', default: '' },
      accent: { type: 'string', default: '#1d63b8' },
      theme: { type: 'string', default: 'light' },
      badge: { type: 'string', default: '' }
    },
    init: function () {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 1024;
      this.canvas.height = Math.round(1024 * (this.data.height / this.data.width));
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;

      const geo = new THREE.PlaneGeometry(this.data.width, this.data.height);
      const mat = new THREE.MeshStandardMaterial({
        map: this.texture,
        roughness: 0.45,
        metalness: 0.05
      });
      this.boardMesh = new THREE.Mesh(geo, mat);

      // Marco de aluminio oscuro
      const frameGeo = new THREE.BoxGeometry(this.data.width + 0.14, this.data.height + 0.14, 0.08);
      const frameMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.4,
        metalness: 0.6
      });
      this.frameMesh = new THREE.Mesh(frameGeo, frameMat);
      this.frameMesh.position.z = -0.045;

      this.group = new THREE.Group();
      this.group.add(this.frameMesh);
      this.group.add(this.boardMesh);
      this.el.setObject3D('mesh', this.group);
      this.draw();
    },
    update: function () {
      if (this.canvas) {
        this.draw();
      }
    },
    draw: function () {
      const ctx = this.canvas.getContext('2d');
      const w = this.canvas.width;
      const h = this.canvas.height;
      const dark = this.data.theme === 'dark';

      ctx.fillStyle = dark ? '#0b192c' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Encabezado
      ctx.fillStyle = this.data.accent;
      ctx.fillRect(0, 0, w, Math.round(h * 0.2));

      if (this.data.badge) {
        ctx.font = 'bold 23px "Segoe UI", Arial, sans-serif';
        const badgeW = Math.ceil(ctx.measureText(this.data.badge).width) + 34;
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(34, 24, badgeW, 46);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(this.data.badge, 51, 55);
        ctx.font = 'bold 38px "Segoe UI", Arial, sans-serif';
        ctx.fillText(this.data.title, 34 + badgeW + 24, Math.round(h * 0.125));
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 40px "Segoe UI", Arial, sans-serif';
        ctx.fillText(this.data.title, 40, Math.round(h * 0.125));
      }

      let y = Math.round(h * 0.30);
      if (this.data.subtitle) {
        ctx.fillStyle = dark ? '#7dd3fc' : '#1d63b8';
        ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
        y = wrapCanvasText(ctx, this.data.subtitle, 44, y, w - 88, 38) + 14;
      }

      if (this.data.body) {
        ctx.fillStyle = dark ? '#e2e8f0' : '#1e293b';
        ctx.font = '26px "Segoe UI", Arial, sans-serif';
        const paragraphs = this.data.body.split('|');
        for (let i = 0; i < paragraphs.length; i++) {
          y = wrapCanvasText(ctx, paragraphs[i].trim(), 44, y, w - 88, 36) + 12;
        }
      }

      // Línea inferior institucional
      ctx.fillStyle = dark ? 'rgba(125,211,252,0.35)' : '#cbd5e1';
      ctx.fillRect(40, h - 54, w - 80, 3);
      ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
      ctx.font = '20px "Segoe UI", Arial, sans-serif';
      ctx.fillText('ESPOCH · FIE · Carrera de Software · Grupo Programadores', 40, h - 22);

      this.texture.needsUpdate = true;
    }
  });

  /* ------------------------------------------------------------------ */
  /* Componente procedural-classroom: arquitectura del aula virtual 3D   */
  /* ------------------------------------------------------------------ */
  AFRAME.registerComponent('procedural-classroom', {
    init: function () {
      const root = new THREE.Group();
      const W = 18;
      const D = 14;
      const H = 4.8;

      const floorTex = createTileTexture('#c2cedb', '#9db0c4', 6, 5);
      const wallTex = createWoodSlatTexture(4);
      const skyTex = createWindowSkyTexture();
      const rackTex = createRackFrontTexture();

      // Piso
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(W, D),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.06 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      // Techo limpio con contraste suave
      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(W, D),
        new THREE.MeshStandardMaterial({ color: '#d7e0ea', roughness: 0.92 })
      );
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = H;
      root.add(ceiling);

      // Paneles LED empotrados en el techo
      const ledMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#e0f2fe',
        emissiveIntensity: 0.85,
        roughness: 0.2
      });
      for (const lx of [-4.5, 0, 4.5]) {
        for (const lz of [-3.4, 2.2]) {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.7), ledMat);
          panel.position.set(lx, H - 0.04, lz);
          root.add(panel);
        }
      }

      const wallMat = new THREE.MeshStandardMaterial({ color: '#d4dde8', roughness: 0.9 });
      const navyMat = new THREE.MeshStandardMaterial({ color: '#0b3b60', roughness: 0.55, metalness: 0.12 });
      const trimMat = new THREE.MeshStandardMaterial({ color: '#1d63b8', roughness: 0.4, metalness: 0.2 });

      // Pared frontal (Norte, z = -D/2)
      const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
      backWall.position.set(0, H / 2, -D / 2);
      root.add(backWall);

      // Panel de madera acústica flanqueando la pizarra frontal
      const slatLeft = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, H - 0.5, 0.12),
        new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.7 })
      );
      slatLeft.position.set(-6.5, H / 2, -D / 2 + 0.08);
      root.add(slatLeft);

      const slatRight = slatLeft.clone();
      slatRight.position.x = 6.5;
      root.add(slatRight);

      // Zócalo institucional azul en paredes
      const baseNorth = new THREE.Mesh(new THREE.BoxGeometry(W, 0.22, 0.08), navyMat);
      baseNorth.position.set(0, 0.11, -D / 2 + 0.04);
      root.add(baseNorth);

      // Pared trasera (Sur, z = +D/2) con ventanal andino
      const southWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
      southWall.position.set(0, H / 2, D / 2);
      southWall.rotation.y = Math.PI;
      root.add(southWall);

      const backWindow = new THREE.Mesh(
        new THREE.PlaneGeometry(11.6, 2.7),
        new THREE.MeshBasicMaterial({ map: skyTex })
      );
      backWindow.position.set(0, 2.5, D / 2 - 0.05);
      backWindow.rotation.y = Math.PI;
      root.add(backWindow);

      // Pared Oeste (x = -W/2) y Este (x = +W/2)
      const westWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
      westWall.position.set(-W / 2, H / 2, 0);
      westWall.rotation.y = Math.PI / 2;
      root.add(westWall);

      const eastWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
      eastWall.position.set(W / 2, H / 2, 0);
      eastWall.rotation.y = -Math.PI / 2;
      root.add(eastWall);

      // Franja superior de identidad institucional en las paredes laterales
      const railGeo = new THREE.BoxGeometry(D, 0.12, 0.06);
      const westRail = new THREE.Mesh(railGeo, trimMat);
      westRail.rotation.y = Math.PI / 2;
      westRail.position.set(-W / 2 + 0.04, 4.15, 0);
      root.add(westRail);

      const eastRail = westRail.clone();
      eastRail.position.x = W / 2 - 0.04;
      root.add(eastRail);

      const northRail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.06), trimMat);
      northRail.position.set(0, 4.15, -D / 2 + 0.04);
      root.add(northRail);

      // Podio central para el holograma 3D de arquitectura
      const podiumBase = new THREE.Mesh(
        new THREE.CylinderGeometry(1.85, 2.1, 0.28, 36),
        new THREE.MeshStandardMaterial({ color: '#0b3b60', roughness: 0.35, metalness: 0.45 })
      );
      podiumBase.position.set(0, 0.14, -0.4);
      root.add(podiumBase);

      const podiumTop = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.55, 0.04, 36),
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: '#1d63b8',
          emissiveIntensity: 0.35,
          roughness: 0.2
        })
      );
      podiumTop.position.set(0, 0.29, -0.4);
      root.add(podiumTop);

      // Senderos luminosos desde el podio hacia cada estación
      const pathMat = new THREE.MeshStandardMaterial({
        color: '#1d63b8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.4,
        roughness: 0.4
      });
      const stations = window.ABP_DATA ? window.ABP_DATA.STATIONS : [];
      stations.forEach((st) => {
        const dx = st.position.x - 0;
        const dz = st.position.z - (-0.4);
        const len = Math.sqrt(dx * dx + dz * dz) - 1.7;
        const angle = Math.atan2(dx, dz);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, Math.max(0.5, len)), pathMat);
        strip.position.set(dx * 0.5, 0.01, -0.4 + dz * 0.5);
        strip.rotation.y = angle;
        root.add(strip);
      });

      // Racks de servidores decorativos junto a la Estación 2 (Diagnóstico)
      const rackMatBody = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5, metalness: 0.55 });
      const rackMatFront = new THREE.MeshStandardMaterial({
        map: rackTex,
        emissive: '#0ea5e9',
        emissiveIntensity: 0.12,
        roughness: 0.35
      });
      for (const rz of [-4.6, -5.65]) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.3, 0.85), rackMatBody);
        rack.position.set(-8.2, 1.15, rz);
        root.add(rack);
        const front = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 2.1), rackMatFront);
        front.position.set(-7.77, 1.15, rz);
        front.rotation.y = Math.PI / 2;
        root.add(front);
      }

      // Estantería técnica junto a la Estación 3 (Consulta conceptual)
      const shelfMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.1, 2.2), shelfMat);
      shelf.position.set(8.45, 1.05, -4.9);
      root.add(shelf);
      const bookColors = ['#0b3b60', '#1d63b8', '#d97706', '#059669', '#dc2626', '#475569'];
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 7; b++) {
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.34, 0.18),
            new THREE.MeshStandardMaterial({ color: bookColors[(row + b) % bookColors.length], roughness: 0.5 })
          );
          book.position.set(8.3, 0.45 + row * 0.62, -5.7 + b * 0.25);
          root.add(book);
        }
      }

      // Cuatro mesas colaborativas con monitores dobles
      const deskTopMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
      const legMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.4 });
      const screenMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: '#1d63b8',
        emissiveIntensity: 0.45,
        roughness: 0.2
      });
      const deskCoords = [
        { x: -3.2, z: 2.3, ry: 0.2 },
        { x: 3.2, z: 2.3, ry: -0.2 },
        { x: -3.2, z: -2.9, ry: -0.18 },
        { x: 3.2, z: -2.9, ry: 0.18 }
      ];
      deskCoords.forEach((d) => {
        const g = new THREE.Group();
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.95), deskTopMat);
        top.position.y = 0.76;
        g.add(top);
        for (const lx of [-0.9, 0.9]) {
          for (const lz of [-0.36, 0.36]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.06), legMat);
            leg.position.set(lx, 0.37, lz);
            g.add(leg);
          }
        }
        // Monitores
        for (const mx of [-0.46, 0.46]) {
          const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), legMat);
          stand.position.set(mx, 0.9, -0.2);
          g.add(stand);
          const mon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.4, 0.04), screenMat);
          mon.position.set(mx, 1.15, -0.2);
          g.add(mon);
        }
        g.position.set(d.x, 0, d.z);
        g.rotation.y = d.ry;
        root.add(g);
      });

      this.el.setObject3D('mesh', root);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Componente architecture-hologram: visualización 3D interactiva      */
  /* Reacciona en vivo a las fases ABP: faulty -> diagnosed -> optimized */
  /* ------------------------------------------------------------------ */
  AFRAME.registerComponent('architecture-hologram', {
    schema: {
      state: { type: 'string', default: 'faulty' }
    },
    init: function () {
      const group = new THREE.Group();
      this.group = group;
      this.time = 0;

      // Anillos orbitales de referencia
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide
      });
      this.ringMat = ringMat;
      this.ringOuter = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.25, 48), ringMat);
      this.ringOuter.rotation.x = -Math.PI / 2;
      this.ringOuter.position.y = 0.02;
      group.add(this.ringOuter);

      this.ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.015, 8, 48), ringMat);
      this.ringInner.rotation.x = Math.PI / 2;
      this.ringInner.position.y = 0.6;
      group.add(this.ringInner);

      // Nodos de la arquitectura web
      const nodeDefs = [
        { key: 'client', pos: [-1.1, 0.62, 0.2], geo: new THREE.BoxGeometry(0.32, 0.24, 0.22), color: '#38bdf8', label: 'Clientes (640)' },
        { key: 'api', pos: [-0.35, 0.82, 0], geo: new THREE.OctahedronGeometry(0.24, 0), color: '#1d63b8', label: 'API Gateway' },
        { key: 'app', pos: [0.35, 0.82, 0], geo: new THREE.BoxGeometry(0.34, 0.34, 0.34), color: '#0ea5e9', label: 'Pool API' },
        { key: 'db', pos: [1.1, 0.56, 0.15], geo: new THREE.CylinderGeometry(0.22, 0.22, 0.42, 20), color: '#ef4444', label: 'BD SQL' },
        { key: 'cache', pos: [0.35, 1.38, -0.35], geo: new THREE.DodecahedronGeometry(0.18, 0), color: '#64748b', label: 'Caché Redis' }
      ];

      this.nodes = {};
      nodeDefs.forEach((n) => {
        const mat = new THREE.MeshStandardMaterial({
          color: n.color,
          emissive: n.color,
          emissiveIntensity: 0.55,
          roughness: 0.25,
          metalness: 0.35,
          transparent: n.key === 'cache',
          opacity: n.key === 'cache' ? 0.25 : 1.0
        });
        const mesh = new THREE.Mesh(n.geo, mat);
        mesh.position.set(n.pos[0], n.pos[1], n.pos[2]);
        group.add(mesh);
        this.nodes[n.key] = mesh;
      });

      // Enlaces entre nodos
      this.linkPairs = [
        ['client', 'api'],
        ['api', 'app'],
        ['app', 'db'],
        ['app', 'cache']
      ];
      this.linkMat = new THREE.LineBasicMaterial({ color: '#f87171', transparent: true, opacity: 0.85 });
      this.linkPairs.forEach((pair) => {
        const p1 = this.nodes[pair[0]].position;
        const p2 = this.nodes[pair[1]].position;
        const geo = new THREE.BufferGeometry().setFromPoints([p1.clone(), p2.clone()]);
        const line = new THREE.Line(geo, this.linkMat);
        group.add(line);
      });

      // Paquetes de datos animados a lo largo de los enlaces
      this.packets = [];
      const pGeo = new THREE.SphereGeometry(0.055, 10, 10);
      for (let i = 0; i < 12; i++) {
        const pairIdx = i % this.linkPairs.length;
        const pMat = new THREE.MeshBasicMaterial({ color: '#fecaca' });
        const sphere = new THREE.Mesh(pGeo, pMat);
        group.add(sphere);
        this.packets.push({
          mesh: sphere,
          pairIdx: pairIdx,
          t: (i / 12) % 1
        });
      }

      // Etiqueta holográfica flotante superior
      this.labelCanvas = document.createElement('canvas');
      this.labelCanvas.width = 768;
      this.labelCanvas.height = 160;
      this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
      this.labelTex.colorSpace = THREE.SRGBColorSpace;
      const labelPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, 0.44),
        new THREE.MeshBasicMaterial({ map: this.labelTex, transparent: true, side: THREE.DoubleSide })
      );
      labelPlane.position.set(0, 1.72, 0);
      this.labelPlane = labelPlane;
      group.add(labelPlane);

      this.el.setObject3D('mesh', group);
      this.applyState(this.data.state);
    },
    update: function (oldData) {
      if (oldData.state !== this.data.state) {
        this.applyState(this.data.state);
      }
    },
    applyState: function (state) {
      const palette = {
        faulty: {
          ring: '#ef4444',
          db: '#ef4444',
          app: '#f97316',
          api: '#dc2626',
          cacheOp: 0.2,
          cacheCol: '#64748b',
          packet: '#fecaca',
          title: 'ARQUITECTURA EN ESTADO CRÍTICO',
          sub: 'Latencia 8 400 ms · Pool saturado · Error 34%'
        },
        diagnosed: {
          ring: '#f59e0b',
          db: '#f59e0b',
          app: '#d97706',
          api: '#eab308',
          cacheOp: 0.55,
          cacheCol: '#f59e0b',
          packet: '#fef08a',
          title: 'CAUSAS RAÍZ IDENTIFICADAS',
          sub: 'Índice ausente · Fuga pool · Sin caché'
        },
        optimized: {
          ring: '#10b981',
          db: '#059669',
          app: '#10b981',
          api: '#06b6d4',
          cacheOp: 1.0,
          cacheCol: '#10b981',
          packet: '#6ee7b7',
          title: 'ARQUITECTURA OPTIMIZADA (OK)',
          sub: 'Latencia 145 ms · CPU 24% · Error 0.2%'
        }
      };

      const cfg = palette[state] || palette.faulty;
      this.speed = state === 'optimized' ? 0.85 : (state === 'diagnosed' ? 0.45 : 0.22);

      this.ringMat.color.set(cfg.ring);
      this.linkMat.color.set(cfg.ring);

      this.nodes.db.material.color.set(cfg.db);
      this.nodes.db.material.emissive.set(cfg.db);
      this.nodes.app.material.color.set(cfg.app);
      this.nodes.app.material.emissive.set(cfg.app);
      this.nodes.api.material.color.set(cfg.api);
      this.nodes.api.material.emissive.set(cfg.api);
      this.nodes.cache.material.color.set(cfg.cacheCol);
      this.nodes.cache.material.emissive.set(cfg.cacheCol);
      this.nodes.cache.material.opacity = cfg.cacheOp;

      this.packets.forEach((p) => p.mesh.material.color.set(cfg.packet));

      // Redibujar etiqueta superior
      const ctx = this.labelCanvas.getContext('2d');
      ctx.clearRect(0, 0, 768, 160);
      ctx.fillStyle = 'rgba(11, 25, 44, 0.88)';
      ctx.fillRect(10, 10, 748, 140);
      ctx.strokeStyle = cfg.ring;
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 748, 140);
      ctx.fillStyle = cfg.packet;
      ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.title, 384, 68);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '26px "Segoe UI", Arial, sans-serif';
      ctx.fillText(cfg.sub, 384, 116);
      this.labelTex.needsUpdate = true;
    },
    tick: function (t, dt) {
      const delta = Math.min(dt / 1000, 0.05);
      this.time += delta;

      this.ringOuter.rotation.z += delta * 0.25;
      this.ringInner.rotation.z -= delta * 0.4;
      this.nodes.api.rotation.y += delta * 0.8;
      this.nodes.cache.rotation.x += delta * 0.6;
      this.nodes.cache.rotation.y += delta * 0.7;

      const pulse = 1 + Math.sin(this.time * (this.data.state === 'faulty' ? 6 : 2.5)) * 0.06;
      this.nodes.db.scale.set(pulse, pulse, pulse);

      const cacheVisible = this.data.state === 'optimized';
      this.packets.forEach((p) => {
        if (p.pairIdx === 3 && !cacheVisible) {
          p.mesh.visible = false;
          return;
        }
        p.mesh.visible = true;
        p.t = (p.t + delta * this.speed) % 1;
        const a = this.nodes[this.linkPairs[p.pairIdx][0]].position;
        const b = this.nodes[this.linkPairs[p.pairIdx][1]].position;
        p.mesh.position.lerpVectors(a, b, p.t);
      });

      // Mantener etiqueta mirando hacia la cámara
      const cam = this.el.sceneEl && this.el.sceneEl.camera;
      if (cam && this.labelPlane) {
        const camPos = new THREE.Vector3();
        cam.getWorldPosition(camPos);
        this.labelPlane.lookAt(camPos.x, this.labelPlane.getWorldPosition(new THREE.Vector3()).y, camPos.z);
      }
    }
  });

  /* ------------------------------------------------------------------ */
  /* Componente abp-station: pedestal 3D interactivo de cada estación    */
  /* ------------------------------------------------------------------ */
  AFRAME.registerComponent('abp-station', {
    schema: {
      stationId: { type: 'int', default: 1 },
      label: { type: 'string', default: 'E1' },
      color: { type: 'string', default: '#1d63b8' },
      status: { type: 'string', default: 'active' } // locked | active | completed
    },
    init: function () {
      const group = new THREE.Group();
      this.group = group;
      this.hovered = false;
      this.baseColor = new THREE.Color(this.data.color);

      // Base circular en piso
      this.floorRingMat = new THREE.MeshBasicMaterial({
        color: this.data.color,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide
      });
      this.floorRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.76, 32), this.floorRingMat);
      this.floorRing.rotation.x = -Math.PI / 2;
      this.floorRing.position.y = 0.02;
      group.add(this.floorRing);

      // Pedestal
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.42, 0.98, 20),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.5 })
      );
      ped.position.y = 0.49;
      group.add(ped);

      // Consola inclinada superior
      this.consoleMat = new THREE.MeshStandardMaterial({
        color: this.data.color,
        emissive: this.data.color,
        emissiveIntensity: 0.5,
        roughness: 0.25
      });
      const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.36), this.consoleMat);
      consoleTop.position.set(0, 1.02, 0.04);
      consoleTop.rotation.x = 0.35;
      group.add(consoleTop);

      // Baliza flotante
      this.beaconMat = new THREE.MeshStandardMaterial({
        color: this.data.color,
        emissive: this.data.color,
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.3
      });
      this.beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.beaconMat);
      this.beacon.position.y = 1.52;
      group.add(this.beacon);

      // Placa numérica sobre la baliza
      const tagCanvas = document.createElement('canvas');
      tagCanvas.width = 256;
      tagCanvas.height = 96;
      this.tagCanvas = tagCanvas;
      this.tagTex = new THREE.CanvasTexture(tagCanvas);
      this.tagTex.colorSpace = THREE.SRGBColorSpace;
      this.tagPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75, 0.28),
        new THREE.MeshBasicMaterial({ map: this.tagTex, transparent: true, side: THREE.DoubleSide })
      );
      this.tagPlane.position.y = 1.9;
      group.add(this.tagPlane);

      this.el.setObject3D('mesh', group);
      this.el.classList.add('clickable');

      this.el.addEventListener('mouseenter', () => {
        this.hovered = true;
        this.beacon.scale.set(1.22, 1.22, 1.22);
      });
      this.el.addEventListener('mouseleave', () => {
        this.hovered = false;
        this.beacon.scale.set(1, 1, 1);
      });
      this.el.addEventListener('click', () => {
        if (window.ABPApp && typeof window.ABPApp.openStation === 'function') {
          window.ABPApp.openStation(this.data.stationId);
        }
      });

      this.applyStatus();
    },
    update: function () {
      if (this.beaconMat) {
        this.applyStatus();
      }
    },
    applyStatus: function () {
      let col = this.data.color;
      let statusTxt = 'ACTIVA';
      if (this.data.status === 'locked') {
        col = '#64748b';
        statusTxt = 'BLOQUEADA';
      } else if (this.data.status === 'completed') {
        col = '#059669';
        statusTxt = 'LISTA';
      }
      this.beaconMat.color.set(col);
      this.beaconMat.emissive.set(col);
      this.consoleMat.color.set(col);
      this.consoleMat.emissive.set(col);
      this.floorRingMat.color.set(col);
      this.floorRingMat.opacity = this.data.status === 'locked' ? 0.35 : 0.85;

      const ctx = this.tagCanvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 96);
      ctx.fillStyle = 'rgba(11, 25, 44, 0.9)';
      ctx.fillRect(6, 6, 244, 84);
      ctx.strokeStyle = col;
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 244, 84);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.data.label, 128, 46);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(statusTxt, 128, 76);
      this.tagTex.needsUpdate = true;
    },
    tick: function (t, dt) {
      const delta = Math.min(dt / 1000, 0.05);
      this.beacon.rotation.y += delta * (this.hovered ? 2.2 : 1.0);
      this.beacon.position.y = 1.52 + Math.sin(t / 450 + this.data.stationId) * 0.07;

      const cam = this.el.sceneEl && this.el.sceneEl.camera;
      if (cam && this.tagPlane) {
        const camPos = new THREE.Vector3();
        cam.getWorldPosition(camPos);
        const tagPos = this.tagPlane.getWorldPosition(new THREE.Vector3());
        this.tagPlane.lookAt(camPos.x, tagPos.y, camPos.z);
      }
    }
  });

  /* ------------------------------------------------------------------ */
  /* Componente student-rig: navegación, límites y teletransporte suave  */
  /* ------------------------------------------------------------------ */
  AFRAME.registerComponent('student-rig', {
    schema: {
      speed: { type: 'number', default: 4.5 }
    },
    init: function () {
      this.keys = {};
      this.targetPos = null;
      this.targetLook = null;
      this.cameraEl = this.el.querySelector('[camera]');

      this.onKeyDown = (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target && e.target.tagName) || '')) return;
        this.keys[e.code] = true;
      };
      this.onKeyUp = (e) => {
        this.keys[e.code] = false;
      };
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
    },
    remove: function () {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
    },
    teleportTo: function (pos, look, instant) {
      if (!pos) return;
      if (instant) {
        this.el.object3D.position.set(pos.x, 0, pos.z);
        this.targetPos = null;
        this.targetLook = null;
        this.applyLook(pos, look);
      } else {
        this.targetPos = new THREE.Vector3(pos.x, 0, pos.z);
        this.targetLook = look ? new THREE.Vector3(look.x, look.y, look.z) : null;
      }
    },
    applyLook: function (pos, look) {
      if (!look || !this.cameraEl) return;
      const dx = look.x - pos.x;
      const dz = look.z - pos.z;
      const dy = look.y - (pos.y || 1.65);
      const horiz = Math.sqrt(dx * dx + dz * dz) || 0.001;
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, horiz);

      const lc = this.cameraEl.components['look-controls'];
      if (lc && lc.yawObject && lc.pitchObject) {
        lc.yawObject.rotation.y = yaw;
        lc.pitchObject.rotation.x = pitch;
      } else {
        this.cameraEl.object3D.rotation.set(pitch, yaw, 0, 'YXZ');
      }
    },
    tick: function (t, dt) {
      const delta = Math.min(dt / 1000, 0.05);
      const pos = this.el.object3D.position;

      if (this.targetPos) {
        pos.lerp(this.targetPos, Math.min(1, delta * 7));
        if (this.targetLook) {
          this.applyLook({ x: pos.x, y: 1.65, z: pos.z }, this.targetLook);
        }
        if (pos.distanceTo(this.targetPos) < 0.04) {
          pos.copy(this.targetPos);
          this.targetPos = null;
        }
        return;
      }

      // Movimiento manual con WASD o flechas
      let forward = 0;
      let strafe = 0;
      if (this.keys.KeyW || this.keys.ArrowUp) forward += 1;
      if (this.keys.KeyS || this.keys.ArrowDown) forward -= 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) strafe -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) strafe += 1;

      if (forward !== 0 || strafe !== 0) {
        const yaw = this.cameraEl ? this.cameraEl.object3D.rotation.y : 0;
        const sin = Math.sin(yaw);
        const cos = Math.cos(yaw);
        const moveX = (-sin * forward + cos * strafe) * this.data.speed * delta;
        const moveZ = (-cos * forward - sin * strafe) * this.data.speed * delta;
        pos.x = Math.max(-7.9, Math.min(7.9, pos.x + moveX));
        pos.z = Math.max(-6.0, Math.min(6.2, pos.z + moveZ));
      }
    }
  });

  /* ------------------------------------------------------------------ */
  /* Componente telemetry-monitor: métricas reales de renderizado        */
  /* ------------------------------------------------------------------ */
  AFRAME.registerComponent('telemetry-monitor', {
    init: function () {
      this.frames = 0;
      this.elapsed = 0;
      this.fpsSamples = [];
      this.startTime = performance.now();

      window.__ABP_TELEMETRY__ = window.__ABP_TELEMETRY__ || {
        domContentLoadedMs: null,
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

      this.el.addEventListener('loaded', () => {
        window.__ABP_TELEMETRY__.sceneLoadedMs = Math.round(performance.now());
      });
    },
    tick: function (t, dt) {
      this.frames += 1;
      this.elapsed += dt;
      if (this.elapsed < 500) return;

      const fps = Math.round((this.frames * 1000) / this.elapsed);
      const frameTimeMs = Number((this.elapsed / Math.max(1, this.frames)).toFixed(2));
      this.frames = 0;
      this.elapsed = 0;

      if (fps > 0) {
        this.fpsSamples.push(fps);
        if (this.fpsSamples.length > 40) this.fpsSamples.shift();
      }

      const avg = this.fpsSamples.length
        ? Math.round(this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length)
        : fps;
      const min = this.fpsSamples.length ? Math.min.apply(null, this.fpsSamples) : fps;

      const renderer = this.el.renderer;
      const info = renderer ? renderer.info : null;
      const mem = performance && performance.memory ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(2)) : null;

      Object.assign(window.__ABP_TELEMETRY__, {
        fpsCurrent: fps,
        fpsAvg: avg,
        fpsMin: min,
        frameTimeMs: frameTimeMs,
        drawCalls: info ? info.render.calls : 0,
        triangles: info ? info.render.triangles : 0,
        geometries: info ? info.memory.geometries : 0,
        textures: info ? info.memory.textures : 0,
        jsHeapMB: mem
      });

      if (window.ABPApp && typeof window.ABPApp.updateTelemetryUI === 'function') {
        window.ABPApp.updateTelemetryUI(window.__ABP_TELEMETRY__);
      }
    }
  });
})();
