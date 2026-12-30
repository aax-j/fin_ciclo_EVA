# Aula Virtual 3D para Aprendizaje Basado en Problemas (ABP) — Tema 7

Proyecto de investigación aplicada e implementación desarrollado por el grupo **Programadores** para la asignatura **Entornos Virtuales de Aprendizaje (EVA)**, Séptimo Semestre — Carrera de Software, Facultad de Informática y Electrónica, **ESPOCH**.

- **Docente:** Ing. Danilo Pástor Ramírez, Ph.D.
- **Integrantes:**
  - Gael Jair Rivera Aguilar (Cód. 7548)
  - Olmer Mateo Armijos Coronel (Cód. 7604)
  - Génesis Marialy Vásconez Tuarez (Cód. 7550)
  - Allison Juliette Jaramillo Romero (Cód. 7522)
- **Tecnologías:** Three.js (instancia única `AFRAME.THREE`) + A-Frame 1.6.0 (WebGL / WebXR) + Node.js HTTP y WebSocket nativo RFC 6455 (100 % offline, cero dependencias externas en servidor).

## Modos disponibles en el Aula Virtual 3D

- **Monousuario:** recorrido individual con progreso guardado en `localStorage`, telemetría en vivo y exportación JSON.
- **Multiusuario LAN (máx. 4 usuarios por aula):**
  - Selector de aula (`Asignación automática`, aulas activas con cupo `N/4` y `LLENA`, o creación de `+ Nueva aula`).
  - Límite estricto de **4 usuarios por aula**: si un aula está llena (`4/4`), el servidor rechaza el ingreso con aviso o asigna automáticamente a `Aula 2`, `Aula 3`, etc.
  - **Avatares 3D personalizables** con `AFRAME.THREE` (nombre flotante, color de chaqueta, tono de piel y accesorio: gafas, visor VR, audífonos o gorra), editables antes de entrar o en vivo desde el botón **`Mi Avatar`**.
  - **Sincronización en tiempo real** del movimiento de avatares, fichas consultadas, avance de estaciones y estado del holograma central dentro de cada aula.
  - **Resumen de contribuciones por integrante** en el panel lateral del equipo y en la **Estación 5 (Validación)** (nombre, color/accesorio, estaciones aportadas, puntos, `% de participación` y reflexión individual), incluido en el JSON exportado.

## Ejecución local y en red LAN (100 % offline)

```powershell
cd aula-virtual-3d
node server.js
```

Al iniciar, `server.js` escucha en `0.0.0.0` (respaldo automático de puerto si `3000` está ocupado o reservado en Windows) e imprime dos direcciones:

- **En tu equipo:** `http://127.0.0.1:3000/?fresh=1`
- **Otros equipos en el mismo Wi-Fi / LAN:** `http://<tu-IP-LAN>:3000/?fresh=1`

> Si Windows Firewall pregunta al arrancar Node.js, permite el acceso en **Redes privadas** (o abre el puerto TCP `3000` entrante). En LAN por `http://` funcionan PC y celular; el modo WebXR (`VR`) requiere `https://` fuera de `localhost`.

**Controles rápidos:** ratón para mirar, `WASD`/flechas para caminar, teclas `1`–`5` para ir a cada estación, `0` para vista general y `E` para interactuar con la estación cercana.

## Entregables del repositorio

| Ruta | Descripción |
| :--- | :--- |
| `aula-virtual-3d/` | Aplicación web 3D interactiva (Monousuario + Multiusuario LAN con `ws-lite.js`, `multiplayer.js` y `vendor/aframe.min.js`). |
| `Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.docx` | Informe técnico final (22 páginas, 15 secciones, formato APA 7 sobre plantilla institucional ESPOCH). |
| `Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.pdf` | Versión PDF exportada del informe final. |
| `evidencias/` | Capturas reales, diagrama de arquitectura, gráfica Chrome vs. Edge, `resultados_pruebas.json` y `page_map.json`. |
| `exposicion/` | Presentación HTML de 10 minutos, respaldo PDF (`Presentacion_Tema7_Programadores.pdf`) y guía de defensa oral. |
| `scripts/` | Suite E2E monousuario (`run_tests_and_capture.js`), suite multiusuario (`test_multiplayer.js`), figuras, constructor Word y sincronización COM. |
| `PLANTILLA_INFORME_TECNICO.docx` | Plantilla institucional original sin modificar. |
| `instrucciones.md` / `r_brica_de_evaluaci_n.md` | Lineamientos y rúbrica oficial de evaluación. |
