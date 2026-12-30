# Guía de Exposición (10 min) y Defensa Oral — Tema 7

**Proyecto:** Aula Virtual 3D para ABP (Monousuario y Multiusuario LAN, máx. 4 usuarios/aula)  
**Grupo:** Programadores (Gael Rivera, Olmer Armijos, Génesis Vásconez, Allison Jaramillo)  
**Asignatura:** Entornos Virtuales de Aprendizaje (EVA) — Séptimo Semestre, ESPOCH  
**Docente:** Ing. Danilo Pástor Ramírez, Ph.D.  
**Demo:** `cd aula-virtual-3d; node server.js` → `http://127.0.0.1:3000/?fresh=1` (y URL LAN para compañeros)

---

## 1. Mapa mental de 1 página (para exponer SIN hojas ni notas)

```text
TEMA 7: AULA VIRTUAL 3D PARA ABP (MONO + MULTI LAN · MÁX. 4/AULA)
 ├── 1. Problema     → Brecha teoría-práctica → Matrículas FIE (8 400 ms, 34% 503, 98% CPU)
 ├── 2. Pedagogía    → ABP en grupos pequeños (4/aula) + CAMIL (presencia, agencia, baja carga)
 ├── 3. Tecnología   → Three.js (AFRAME.THREE) + A-Frame 1.6.0 + Node HTTP + WebSocket RFC 6455
 ├── 4. Visibilidad  → Pizarra panorámica + Panel Ver Problema (P) + Holograma con nodos etiquetados
 ├── 5. Colaboración → Borrador en vivo + Co-validación E1–E3 (Autor + Revisor) + E4 máx. 2 parches + Chat
 ├── 6. Pruebas      → 10/10 E2E (96/100) + 7/7 LAN (4/4, room_full, collab_limit) + 0 errores consola
 │                     Carga 120–472 ms | 149 draw calls | 5 488 triángulos | 12.1–18.1 MB heap
 └── 7. Futuro       → Persistencia SQLite, voz WebRTC, InstancedMesh y piloto SUS ≥20 alumnos
```

---

## 2. Cronograma exacto (10:00 min)

| Diap. | Tiempo | Duración | Punto clave | Modo 4 expositores |
| :---: | :---: | :---: | :--- | :--- |
| 1 | 0:00–0:35 | 35 s | Tema 7, modo Mono y Multi LAN, cero dependencias externas. | Gael |
| 2 | 0:35–1:20 | 45 s | Por qué diapositivas no bastan y valor del límite 4/aula. | Génesis |
| 3 | 1:20–2:30 | 70 s | ABP en grupos pequeños + CAMIL (presencia, agencia, claridad). | Génesis |
| 4 | 2:30–3:45 | 75 s | Arquitectura 4 capas: `AFRAME.THREE` + `ws-lite.js` RFC 6455. | Gael |
| 5 | 3:45–4:25 | 40 s | 5 estaciones y caída escalonada `8 400 → 2 900 → 680 → 145 ms`. | Olmer |
| 6 | 4:25–7:10 | **2 min 45 s** | **DEMO EN VIVO:** `P` Ver Problema → `1`–`2` co-validación → `4` parches → `5` roles. | Olmer |
| 7 | 7:10–8:15 | 65 s | Chrome vs. Edge bajo SwiftShader (120–472 ms, 13–48 FPS). | Allison |
| 8 | 8:15–9:00 | 45 s | 10/10 E2E (`96/100`), 7/7 LAN y 2 pestañas Chrome con 0 errores. | Allison |
| 9 | 9:00–9:40 | 40 s | Conclusiones + limitaciones honestas (RAM, sin voz, piloto SUS). | Gael |
| 10 | 9:40–10:00 | 20 s | Cierre e invitación a preguntas. | Todos / Gael |

---

## 3. Banco de 15 preguntas probables (respuestas de 20–35 s)

1. **¿Cómo garantizan que en Multiusuario realmente colaboren y no gane el primero?**  
   En E1 a E3 activamos co-validación obligatoria: un integrante propone y otro distinto debe revisar y confirmar desde el banner superior; el servidor bloquea la auto-confirmación. Además, en E4 cada persona puede aplicar máximo 2 de los 3 parches, obligando a repartirse el trabajo.

2. **¿Qué pasa si entra un 5.º usuario a un aula llena?**  
   Cada sala tiene límite estricto de 4 usuarios. Si el 5.º selecciona manualmente un aula `4/4`, el servidor responde `room_full` y la bloquea; con *Asignación automática*, crea `Aula 2` automáticamente con progreso aislado.

3. **¿Cómo saben qué aportó cada integrante al final?**  
   El servidor registra cada rol y acción (`Propuesta E1`, `Revisión E1`, `Parche SQL`, `Parche Pool`, `Parche Redis`, `Fichas` y `Reflexión E5`), calcula puntos y porcentaje de participación, y los muestra en Estación 5 y en el JSON exportado.

4. **¿Usaron Socket.io u otra librería externa para WebSocket?**  
   No. Programamos `ws-lite.js` siguiendo RFC 6455 usando únicamente `http` y `crypto` nativos de Node.js. Así el proyecto sigue siendo 100 % offline y sin dependencias adicionales en servidor.

5. **¿Cómo resuelven que el usuario no entienda el problema general?**  
   Reemplazamos la pizarra inicial por una pizarra panorámica dividida en texto claro y telemetría en vivo, movimos la placa del holograma al borde del podio, etiquetamos cada nodo (`Clientes`, `API`, `Pool`, `BD SQL`, `Redis`) y agregamos el panel `Ver Problema` con tecla `P`.

6. **¿En Monousuario también se ve cómo se resuelve el problema?**  
   Sí. Cada parche en Estación 4 se aplica de forma individual y baja la latencia en vivo (`8 400 → 2 900 → 680 → 145 ms`), encendiendo en verde el nodo respectivo tanto en 3D como en el panel `Ver Problema`.

7. **¿Por qué cambiaron del puerto 8080 al 3000?**  
   En Windows 11 el puerto 8080 suele estar reservado por Hyper-V, WSL2 o WinNAT, generando `EACCES`. Ahora `server.js` inicia en `3000`, escucha en `0.0.0.0` para LAN y tiene respaldo automático si el puerto está ocupado.

8. **¿Por qué eligieron Three.js + A-Frame en lugar de Unity o FrameVR?**  
   Corre en navegador sin instalaciones pesadas ni licencias, `vendor/aframe.min.js` pesa solo 1.41 MB en local y nos dio control total sobre la lógica ABP, la red LAN y la telemetría.

9. **¿Qué ventaja tiene usar `AFRAME.THREE`?**  
   Mantiene una sola instancia de Three.js en memoria, evitando conflictos de materiales o contextos WebGL y reduciendo el peso offline.

10. **¿Funciona con gafas VR reales?**  
    La arquitectura soporta WebXR del W3C. En LAN por `http://` corre en PC y celular; para activar el modo visor VR fuera de `localhost` basta servirlo bajo `https://`.

11. **¿Por qué los FPS de escritorio marcaron 13–17 FPS en la tabla?**  
    Las pruebas automatizadas corrieron *headless* sobre SwiftShader (WebGL por CPU, sin GPU). Aun así en móvil marcó 45–48 FPS y en un navegador normal con aceleración GPU la fluidez es mucho mayor.

12. **¿Cómo evitaron que el cálculo de puntaje penalizara los 3 parches de E4?**  
    Ajustamos el baseline de `computeFinalScore()` a 6 intentos válidos (E1, E2, E3 más los 3 parches de E4), de modo que sin errores da 100/100 y con el error intencional de `TC-04` da exactamente 96/100.

13. **¿Realmente encuestaron a estudiantes con SUS?**  
    No inventamos encuestas. La escala SUS (Brooke, 1996) está programada y verificada matemáticamente (`92.5/100` en `TC-08`), lista para aplicarse en un piloto real con al menos 20 estudiantes.

14. **¿Cuáles son las limitaciones actuales?**  
    Las salas se guardan en memoria RAM (sin persistencia en base de datos), la coordinación usa chat de texto sin audio WebRTC y el piloto SUS con usuarios reales está pendiente.

15. **¿Qué mejorarían en una siguiente versión?**  
    Primero persistencia en SQLite para conservar sesiones y notas; segundo voz opcional con WebRTC dentro de cada aula; y tercero `THREE.InstancedMesh` para reducir los 149 draw calls actuales.
