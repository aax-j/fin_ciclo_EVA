# Guía de Exposición (10 min) y Defensa Oral — Tema 7

**Proyecto:** Aula Virtual 3D para la enseñanza de Aprendizaje Basado en Problemas (ABP)  
**Grupo:** Programadores (Gael Rivera, Olmer Armijos, Génesis Vásconez, Allison Jaramillo)  
**Asignatura:** Entornos Virtuales de Aprendizaje (EVA) — Séptimo Semestre, ESPOCH  
**Docente:** Ing. Danilo Pástor Ramírez, Ph.D.  
**Archivos de apoyo:** `exposicion/Presentacion_Tema7_Programadores.html` (y su respaldo PDF) · Demo en `http://127.0.0.1:8080`

---

## 1. Estrategia estricta frente a la rúbrica (Nivel Óptimo)

- **Exposición (1/1 punto):**
  - *Desenvolvimiento:* Memoriza únicamente el **mapa mental de la Sección 2**; **no lleves hojas, celular ni notas**.
  - *Precisión:* Respeta los cortes de tiempo de la Sección 3 (**total: 10:00 min exactos**).
  - *Ejecución:* Las diapositivas tienen menos de 25 palabras cada una y mucho apoyo visual. Mira al docente y al curso; señala la captura solo 1–2 segundos cuando sea necesario.
  - *Seguridad:* Ten el servidor `node aula-virtual-3d/server.js` **encendido antes de pasar al frente** y la pestaña `http://127.0.0.1:8080/?fresh=1` abierta. Si falla el proyector o el ratón, usa las capturas de la Diapositiva 6 sin interrumpir el ritmo.
- **Respuestas a preguntas (1/1 punto):**
  - *Efectividad:* Responde primero **en una frase directa** lo que preguntó el docente.
  - *Seguridad:* Mantén la mirada en el docente; **no mires a tus compañeros** buscando confirmación.
  - *Precisión:* Fórmula **20–35 segundos**: **Respuesta directa → Dato/evidencia real del proyecto → Cierre corto**.

---

## 2. Mapa mental de 1 página (para ensayar y exponer SIN notas)

```text
TEMA 7: AULA VIRTUAL 3D PARA ABP (GRUPO PROGRAMADORES)
 ├── 1. Problema    → Teoría estática no entrena diagnóstico real → Caso Matrículas FIE (8 400 ms, 34% 503, 98% CPU)
 ├── 2. Pedagogía   → ABP (Barrows, Hmelo-Silver, O'Grady) + CAMIL (presencia, agencia, baja carga cognitiva)
 ├── 3. Tecnología  → Three.js (AFRAME.THREE, instancia única) + A-Frame 1.6.0 + Node.js 100% offline + WebXR
 ├── 4. 5 Estaciones→ E1 Problema → E2 Logs (ámbar) → E3 Fichas → E4 Parches (verde) → E5 Métricas + SUS + JSON
 ├── 5. Pruebas     → Chrome y Edge × 3 resoluciones (SwiftShader headless) | 10/10 E2E | 0 errores consola
 │                    Carga: 105–408 ms | 127 draw calls | 5 324 triángulos | 8.77 MB heap
 └── 6. Cierre      → Monousuario y SUS pendiente piloto → Futuro: WebSockets, InstancedMesh, piloto ≥20 alumnos
```

---

## 3. Cronograma exacto de 10 minutos

| Diap. | Tiempo | Duración | Idea clave que dices (en tus palabras) | Modo 4 expositores |
| :---: | :---: | :---: | :--- | :--- |
| 1 | 0:00–0:35 | 35 s | Saludo, Tema 7, reto de unir Aula 3D + ABP con software propio offline. | Gael |
| 2 | 0:35–1:20 | 45 s | Por qué diapositivas no bastan; caso real de Matrículas FIE; ventaja de web abierta sin licencias. | Génesis |
| 3 | 1:20–2:30 | 70 s | Ciclo ABP (problema antes de teoría) y cómo CAMIL justifica presencia, agencia y HUD limpio. | Génesis |
| 4 | 2:30–3:45 | 75 s | Arquitectura de 4 capas; por qué usamos `AFRAME.THREE` (instancia única) y `vendor/aframe.min.js`. | Gael |
| 5 | 3:45–4:25 | 40 s | Mapa de las 5 estaciones y cómo el holograma pasa de crítico a óptimo. | Olmer |
| 6 | 4:25–7:10 | **2 min 45 s** | **DEMO EN VIVO:** `0` Vista general → `1` Problema → `2` Diagnóstico (ámbar) → `4` Parches (verde) → `5` Validación. | Olmer |
| 7 | 7:10–8:15 | 65 s | Ambientes reales Chrome vs. Edge bajo SwiftShader; explicar honestamente carga (105–408 ms) y FPS (14–50). | Allison |
| 8 | 8:15–9:00 | 45 s | 10/10 E2E, 0 errores, 127 draw calls, `scoreABP=96` (por probar error en TC-04) y móvil sin overflow. | Allison |
| 9 | 9:00–9:40 | 40 s | 3 conclusiones alineadas a objetivos + limitaciones honestas y trabajo futuro. | Gael |
| 10 | 9:40–10:00 | 20 s | Cierre corto e invitación a preguntas. | Todos / Gael |

> **Nota para exposición individual:** si presentas tú solo, mantén exactamente los mismos tiempos (total 10:00 min). Ensaya una vez con cronómetro; si te retrasas en la demo, salta directo de Estación `2` a `4` (el mensaje central ya se ve con el cambio de color del holograma).

---

## 4. Banco de 15 preguntas probables del docente (20–35 s cada una)

### A. Pedagogía y ABP
1. **¿Qué diferencia este aula virtual de un simple cuestionario web?**
   > La diferencia es el contexto espacial y la agencia visual. En un cuestionario el estudiante solo marca opciones; aquí recorre cinco zonas que reflejan las fases del ABP y ve en el holograma central cómo el diagnóstico y los parches cambian el estado de la arquitectura. Eso alinea la actividad con la presencia y agencia que plantea el modelo CAMIL.

2. **¿Por qué usan cinco estaciones y no una sola pantalla?**
   > Porque el ABP exige respetar el orden cognitivo: primero delimitar hechos, luego analizar evidencias, investigar conceptos y recién después proponer una solución. Separarlas en cinco estaciones con bloqueo progresivo evita que el estudiante adivine la respuesta sin pasar por el diagnóstico.

3. **¿Cómo aplican la retroalimentación formativa?**
   > Si el estudiante clasifica mal un hecho o elige un parche inseguro, la estación bloquea el avance, explica qué evidencia falta y registra el intento adicional restando cuatro puntos al puntaje final. Así lo comprobamos en el caso de prueba TC-04, donde el puntaje bajó de 100 a 96.

4. **¿El estudiante puede aprender conceptos si solo interactúa con el caso?**
   > Sí, porque la Estación 3 obliga a abrir tres fichas técnicas sobre índices B-Tree con SQL parametrizado, connection pooling con `finally` y caché Redis con TTL, y luego aprobar una comprobación conceptual antes de entrar al laboratorio de código.

5. **¿Realmente validaron la usabilidad con estudiantes usando SUS?**
   > No inventamos encuestas. El instrumento SUS de Brooke (1996) está programado y validado matemáticamente en la Estación 5; en la prueba automatizada TC-08 verificamos el cálculo exacto (`92.5/100`), y dejamos como trabajo futuro aplicarlo en un piloto real con al menos 20 estudiantes.

### B. Arquitectura y Decisiones Técnicas
6. **¿Por qué eligieron Three.js + A-Frame en lugar de Unity o FrameVR?**
   > Porque A-Frame y Three.js corren nativamente en cualquier navegador con WebGL, ocupan apenas 1.41 MB en local y no dependen de licencias ni internet. Unity exigía builds pesados y FrameVR nos quitaba control sobre el código de evaluación y el funcionamiento offline.

7. **¿Qué ventaja tiene usar `AFRAME.THREE` en vez de instalar `three` aparte?**
   > Evita cargar dos instancias distintas de Three.js en memoria, lo que suele romper materiales, texturas o contextos WebGL. Además reduce el tamaño del paquete offline y asegura compatibilidad total con la versión 1.6.0 de A-Frame.

8. **¿Por qué generaron el aula por código en vez de importar modelos `.glb`?**
   > Para controlar el peso y el conteo de triángulos. El aula completa pesa pocos kilobytes en JavaScript, tiene 5 324 triángulos y 127 draw calls, y carga en 105 a 408 ms sin descargar mallas externas pesadas.

9. **¿Cómo logran que el texto de las pizarras 3D se vea nítido en español?**
   > En vez de `<a-text>`, creamos el componente `canvas-board` que dibuja cada pizarra sobre un `<canvas>` 2D de alta resolución y lo aplica como `CanvasTexture` con acentos y ñ exactos.

10. **¿Funciona con gafas de realidad virtual reales?**
    > Sí en lo arquitectónico, porque A-Frame 1.6.0 se apoya en la API WebXR del W3C y los pedestales funcionan con raycaster. En esta entrega priorizamos el modo escritorio y móvil para el laboratorio, y el modo visor solo requiere servir la escena por HTTPS o `localhost` en un navegador compatible con WebXR.

### C. Pruebas, Métricas y Limitaciones
11. **¿Por qué los FPS de escritorio marcaron 14 a 17 FPS en su tabla?**
    > Porque las pruebas automatizadas corrieron en modo *headless* sobre SwiftShader, que renderiza WebGL por CPU sin tarjeta gráfica dedicada. Aun en ese escenario conservador, en móvil (390×844) alcanzó 48 a 50 FPS, y en un navegador normal con GPU la fluidez es mucho mayor.

12. **¿Cómo verificaron que el lienzo WebGL no saliera negro en las pruebas?**
    > Usamos `gl.readPixels` en una cuadrícula de 48 puntos sobre el contexto WebGL real, validando luminancia promedio mayor a 15 y al menos 4 cubetas distintas de color. En las capturas reales obtuvimos entre 156 y 215 de luminancia promedio.

13. **¿Cuáles son las métricas más importantes del caso ABP y de dónde salen?**
    > Las métricas de 8 400 ms → 145 ms, 34 % → 0.2 % de errores 503 y 98 % → 24 % de CPU corresponden al **escenario didáctico simulado** de Matrículas FIE; en cambio, la carga (105–408 ms), los FPS, los 127 draw calls y el heap JS (8.77–18.11 MB) son **mediciones reales** de nuestra aplicación 3D.

14. **¿Cuál es la principal limitación actual de su prototipo?**
    > Es monousuario y el caso está definido en `abp-data.js`. Aunque la escena ya está lista para crecer, todavía no incluye avatares sincronizados para trabajo colaborativo en tiempo real ni un editor visual para docentes.

15. **Si tuvieran un mes más, ¿qué mejorarían primero?**
    > Primero añadiríamos WebSockets en Node.js para sesiones colaborativas de grupos de tres a cuatro estudiantes; segundo usaríamos `THREE.InstancedMesh` para bajar los draw calls a menos de 60; y tercero ejecutaríamos un piloto real con pre-test, post-test y cuestionario SUS.
