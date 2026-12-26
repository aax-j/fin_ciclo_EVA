(function (global) {
  'use strict';

  /**
   * Datos pedagógicos del caso ABP aplicado a Ingeniería de Software:
   * "Incidente crítico en el Sistema Académico de Matrículas FIE-ESPOCH"
   * Estructurado según las fases del ABP (Barrows, 1996; Morales Bueno & Landa Fitzgerald, 2004; Hmelo-Silver, 2004).
   */
  const ABP_CASE = {
    id: 'abp-matriculas-fie-2026',
    title: 'Crisis de rendimiento y seguridad en el Sistema de Matrículas FIE',
    course: 'Entornos Virtuales de Aprendizaje (EVA) — Tema 7',
    group: 'Programadores',
    institution: 'ESPOCH · Facultad de Informática y Electrónica · Carrera de Software',
    summary:
      'Durante la apertura de matrículas ordinarias, el módulo de consulta de cupos presentó latencia de 8 400 ms, errores HTTP 503 en 34 % de las peticiones y uso sostenido de CPU al 98 % en la base de datos. Tu misión es recorrer las 5 estaciones ABP dentro del aula virtual 3D para delimitar el problema, diagnosticar causas raíz, estudiar los fundamentos, aplicar correcciones sobre la arquitectura y validar el resultado.',
    beforeMetrics: {
      latencyMs: 8400,
      errorRatePct: 34.0,
      cpuPct: 98
    },
    afterMetrics: {
      latencyMs: 145,
      errorRatePct: 0.2,
      cpuPct: 24
    }
  };

  const STATIONS = [
    {
      id: 1,
      code: 'E1',
      shortLabel: '1. Problema',
      title: 'Estación 1 — Planteamiento del Problema',
      subtitle: 'Fase ABP: Presentación y clarificación de hechos',
      position: { x: 0, y: 0, z: -5.4 },
      boardPos: { x: 0, y: 2.35, z: -6.72 },
      boardRot: { x: 0, y: 0, z: 0 },
      camPos: { x: 0, y: 1.65, z: -2.0 },
      camLook: { x: 0, y: 1.9, z: -6.7 },
      color: '#1d63b8',
      scenarioText:
        'A las 08:05 del primer día de matrículas, 640 estudiantes consultan cupos simultáneamente. El panel de administración muestra respuestas superiores a 8 segundos y bloqueos intermitentes.',
      facts: [
        {
          id: 'f1',
          text: 'El endpoint GET /api/cupos promedia 8 400 ms bajo 640 usuarios concurrentes.',
          answer: 'hecho'
        },
        {
          id: 'f2',
          text: 'Seguramente los navegadores de los estudiantes causaron la caída de la base de datos.',
          answer: 'suposicion'
        },
        {
          id: 'f3',
          text: 'El 34 % de las solicitudes termina en error HTTP 503 por agotamiento de conexiones.',
          answer: 'hecho'
        },
        {
          id: 'f4',
          text: 'Agregar más memoria RAM al servidor DNS resolverá los bloqueos SQL.',
          answer: 'suposicion'
        }
      ],
      problemQuestion: '¿Cuál es el enunciado central del problema que el equipo debe resolver?',
      problemOptions: [
        {
          id: 'a',
          label: 'Cambiar el color y tipografía de la interfaz de matrículas para reducir el tráfico.',
          correct: false
        },
        {
          id: 'b',
          label:
            'Identificar y corregir el cuello de botella entre API y base de datos que dispara la latencia, satura conexiones y expone la consulta de cupos.',
          correct: true
        },
        {
          id: 'c',
          label: 'Restringir el acceso al sistema para que solo se matricule un estudiante cada diez minutos.',
          correct: false
        }
      ]
    },
    {
      id: 2,
      code: 'E2',
      shortLabel: '2. Diagnóstico',
      title: 'Estación 2 — Diagnóstico y Evidencias',
      subtitle: 'Fase ABP: Lluvia de ideas, hipótesis y análisis de evidencias',
      position: { x: -6.1, y: 0, z: -2.2 },
      boardPos: { x: -8.68, y: 2.15, z: -2.2 },
      boardRot: { x: 0, y: 90, z: 0 },
      camPos: { x: -3.2, y: 1.65, z: -1.1 },
      camLook: { x: -8.6, y: 1.75, z: -2.2 },
      color: '#dc2626',
      logs: [
        { level: 'warn', text: '[08:06:11] API  pool_active=100/100 queue_wait=6200ms endpoint=/api/cupos' },
        { level: 'err', text: '[08:06:14] DB   SLOW_QUERY (7840ms) Full Table Scan en tabla inscripciones (420k filas)' },
        { level: 'err', text: '[08:06:15] SEC  Consulta SQL construida por concatenación directa: WHERE periodo = \'$input\'' },
        { level: 'err', text: '[08:06:17] API  UnhandledException antes de conn.release(); fuga de conexión detectada' },
        { level: 'warn', text: '[08:06:19] MEM  Peticiones repetidas de los mismos catálogos estáticos (92% idénticas)' }
      ],
      hypothesesPrompt:
        'A partir de los logs del rack de servidores, selecciona exactamente las 3 causas raíz reales:',
      hypotheses: [
        {
          id: 'h1',
          label: 'Falta de índice compuesto y consulta SQL sin parametrizar (escaneo completo + riesgo de inyección).',
          correct: true
        },
        {
          id: 'h2',
          label: 'Desincronización del reloj de zona horaria del monitor del laboratorio.',
          correct: false
        },
        {
          id: 'h3',
          label: 'Fuga de conexiones y pool saturado por no liberar el recurso dentro de un bloque finally.',
          correct: true
        },
        {
          id: 'h4',
          label: 'Ausencia de caché para catálogos de cupos altamente repetidos y falta de paginación.',
          correct: true
        },
        {
          id: 'h5',
          label: 'Uso de certificados HTTPS con cifrado TLS 1.3 en el balanceador.',
          correct: false
        }
      ]
    },
    {
      id: 3,
      code: 'E3',
      shortLabel: '3. Consulta',
      title: 'Estación 3 — Investigación Autodirigida',
      subtitle: 'Fase ABP: Estudio de conceptos clave antes de diseñar la solución',
      position: { x: 6.1, y: 0, z: -2.2 },
      boardPos: { x: 8.68, y: 2.15, z: -2.2 },
      boardRot: { x: 0, y: -90, z: 0 },
      camPos: { x: 3.2, y: 1.65, z: -1.1 },
      camLook: { x: 8.6, y: 1.75, z: -2.2 },
      color: '#d97706',
      cards: [
        {
          id: 'c1',
          title: 'Ficha 1: Índices B-Tree y consultas parametrizadas',
          tag: 'Base de datos y seguridad',
          content:
            'Un índice compuesto sobre (periodo_id, asignatura_id) reduce búsquedas de O(n) a O(log n), evitando recorridos completos de 420 000 filas. Las consultas preparadas separan el código SQL de los datos del usuario, mitigando la inyección SQL.'
        },
        {
          id: 'c2',
          title: 'Ficha 2: Connection Pooling y liberación segura',
          tag: 'Concurrencia y estabilidad',
          content:
            'Un pool acotado (por ejemplo, 25 conexiones activas con acquireTimeout de 2 000 ms) reutiliza sesiones hacia la BD. Todo préstamo de conexión debe liberarse en un bloque try/finally para impedir fugas cuando ocurre una excepción.'
        },
        {
          id: 'c3',
          title: 'Ficha 3: Caché en memoria (TTL) y paginación',
          tag: 'Escalabilidad de lectura',
          content:
            'Cuando el 92 % de las lecturas repite el mismo catálogo en segundos, una caché en memoria (Redis) con TTL corto de 15 s absorbe la carga pico y protege la BD. La paginación acota el tamaño de cada respuesta JSON.'
        }
      ],
      quizQuestion:
        'Verificación conceptual: ¿qué combinación resuelve al mismo tiempo el recorrido completo de tabla y la vulnerabilidad de inyección SQL?',
      quizOptions: [
        { id: 'q1', label: 'Aumentar el tiempo de espera del cliente HTTP a 60 segundos.', correct: false },
        {
          id: 'q2',
          label: 'Crear un índice compuesto sobre las columnas de filtro y usar sentencias preparadas con parámetros.',
          correct: true
        },
        { id: 'q3', label: 'Desactivar el registro de consultas lentas para liberar espacio en disco.', correct: false }
      ]
    },
    {
      id: 4,
      code: 'E4',
      shortLabel: '4. Solución',
      title: 'Estación 4 — Diseño e Implementación de la Solución',
      subtitle: 'Fase ABP: Construcción técnica e impacto inmediato en el holograma 3D',
      position: { x: 5.5, y: 0, z: 3.4 },
      boardPos: { x: 8.68, y: 2.15, z: 3.4 },
      boardRot: { x: 0, y: -90, z: 0 },
      camPos: { x: 2.5, y: 1.7, z: 3.4 },
      camLook: { x: 0, y: 1.8, z: -0.4 },
      color: '#0891b2',
      fixes: [
        {
          id: 'fix1',
          title: '1. Consulta SQL de cupos y esquema de indexación',
          currentCode: "SELECT * FROM inscripciones WHERE periodo = '" + "${periodo}" + "'; -- sin índice",
          options: [
            {
              id: 'a',
              label: 'SELECT * FROM inscripciones WHERE periodo = ${periodo} ORDER BY RAND();',
              correct: false
            },
            {
              id: 'b',
              label:
                'CREATE INDEX idx_insc_periodo_asig ON inscripciones(periodo_id, asignatura_id);\nSELECT asignatura_id, cupos_disponibles FROM inscripciones WHERE periodo_id = $1 LIMIT $2 OFFSET $3;',
              correct: true
            }
          ]
        },
        {
          id: 'fix2',
          title: '2. Gestión del pool de conexiones en la API',
          currentCode: 'const conn = await pool.connect();\nreturn await conn.query(sql, params); // sin finally',
          options: [
            {
              id: 'a',
              label:
                'const conn = await pool.connect(); // max: 25, idleTimeout: 10000\ntry { return await conn.query(sql, params); }\nfinally { conn.release(); }',
              correct: true
            },
            {
              id: 'b',
              label: 'Abrir una conexión nueva por petición sin límite y cerrarla al reiniciar el servidor.',
              correct: false
            }
          ]
        },
        {
          id: 'fix3',
          title: '3. Estrategia de lectura en horas pico',
          currentCode: 'Consultar siempre PostgreSQL directamente para los 640 clientes concurrentes.',
          options: [
            {
              id: 'a',
              label: 'Caché Redis con clave cupos:{periodo}:{pag}, TTL de 15 s e invalidación al confirmar matrícula.',
              correct: true
            },
            {
              id: 'b',
              label: 'Reintentar automáticamente 10 veces sin pausa cuando la BD responde con error 503.',
              correct: false
            }
          ]
        }
      ]
    },
    {
      id: 5,
      code: 'E5',
      shortLabel: '5. Validación',
      title: 'Estación 5 — Validación y Reflexión Metacognitiva',
      subtitle: 'Fase ABP: Verificación de resultados, transferencia y escala SUS',
      position: { x: -5.5, y: 0, z: 3.4 },
      boardPos: { x: -8.68, y: 2.15, z: 3.4 },
      boardRot: { x: 0, y: 90, z: 0 },
      camPos: { x: -2.6, y: 1.7, z: 3.6 },
      camLook: { x: 0, y: 1.8, z: -0.4 },
      color: '#059669',
      reflectionPrompt:
        'Reflexión ABP: ¿qué aprendizaje clave puedes transferir a futuros sistemas web de alta concurrencia?',
      reflectionPlaceholder:
        'Ejemplo: antes de escalar hardware conviene medir con logs, indexar consultas, liberar conexiones en finally y proteger lecturas frecuentes con caché.',
      susItems: [
        'Creo que me gustaría usar este entorno virtual 3D con frecuencia.',
        'Encontré el entorno innecesariamente complejo.',
        'Pensé que el entorno era fácil de usar.',
        'Creo que necesitaría soporte técnico para usar este entorno.',
        'Encontré las distintas estaciones bien integradas.',
        'Hubo demasiada inconsistencia en el entorno.',
        'Imagino que la mayoría aprendería a usarlo rápidamente.',
        'Encontré el recorrido muy engorroso de usar.',
        'Me sentí seguro al navegar e interactuar en el aula.',
        'Necesité aprender muchas cosas antes de poder avanzar.'
      ]
    }
  ];

  const CAMERA_PRESETS = {
    0: { pos: { x: 2.6, y: 2.35, z: 5.8 }, look: { x: 0, y: 1.55, z: -1.8 }, label: 'Vista general' },
    1: STATIONS[0],
    2: STATIONS[1],
    3: STATIONS[2],
    4: STATIONS[3],
    5: STATIONS[4]
  };

  global.ABP_DATA = {
    ABP_CASE,
    STATIONS,
    CAMERA_PRESETS
  };
})(window);
