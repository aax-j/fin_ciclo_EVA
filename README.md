# Aula Virtual 3D para Aprendizaje Basado en Problemas (ABP) — Tema 7

Proyecto de investigación aplicada e implementación desarrollado por el grupo **Programadores** para la asignatura **Entornos Virtuales de Aprendizaje (EVA)**, Séptimo Semestre — Carrera de Software, Facultad de Informática y Electrónica, **ESPOCH**.

- **Docente:** Ing. Danilo Pástor Ramírez, Ph.D.
- **Integrantes:**
  - Gael Jair Rivera Aguilar (Cód. 7548)
  - Olmer Mateo Armijos Coronel (Cód. 7604)
  - Génesis Marialy Vásconez Tuarez (Cód. 7550)
  - Allison Juliette Jaramillo Romero (Cód. 7522)
- **Tecnologías:** Three.js (instancia única `AFRAME.THREE`) + A-Frame 1.6.0 (WebGL / WebXR) + Node.js HTTP nativo (100 % offline).

## Entregables del repositorio

| Ruta | Descripción |
| :--- | :--- |
| `aula-virtual-3d/` | Aplicación web 3D interactiva con 5 estaciones ABP y holograma central reactivo (`vendor/aframe.min.js` incluido para uso sin internet). |
| `Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.docx` | Informe técnico final (22 páginas, 15 secciones, formato APA 7 sobre plantilla institucional ESPOCH). |
| `Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.pdf` | Versión PDF exportada del informe final. |
| `evidencias/` | Capturas reales, diagrama de arquitectura, gráfica Chrome vs. Edge, `resultados_pruebas.json` y `page_map.json`. |
| `exposicion/` | Presentación HTML de 10 minutos, respaldo PDF (`Presentacion_Tema7_Programadores.pdf`) y guía de defensa oral con 15 preguntas probables. |
| `scripts/` | Suite automatizada CDP (`run_tests_and_capture.js`), generador de figuras, constructor del informe Word y sincronización COM de páginas. |
| `PLANTILLA_INFORME_TECNICO.docx` | Plantilla institucional original sin modificar. |
| `instrucciones.md` / `r_brica_de_evaluaci_n.md` | Lineamientos y rúbrica oficial de evaluación. |

## Ejecución local de la demo (100 % offline)

```powershell
cd aula-virtual-3d
node server.js
```

Abrir en Google Chrome o Microsoft Edge:

- `http://127.0.0.1:8080/?fresh=1` (estado inicial limpio `0/5`)

**Controles rápidos:** ratón para mirar, `WASD`/flechas para caminar, teclas `1`–`5` para ir a cada estación, `0` para vista general y `E` para interactuar con la estación cercana.
