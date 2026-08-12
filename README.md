# Mi Rendimiento · Rugby

App personal de Santiago (M15, Tucumán Lawn Tennis Club) para registrar **partidos** y **testeos
físicos** —incluido el Bronco test— y ver cómo evoluciona el rendimiento a lo largo de la temporada.

Es una PWA: se instala en el celular como una app más, funciona sin internet y guarda los datos
en el propio dispositivo.

## Qué registra

**Partidos**
- Fecha, rival, torneo, puesto, minutos jugados y resultado
- Defensa: tackles hechos y errados, turnovers ganados, penales cometidos
- Ataque: carreras, metros, quiebres, rivales superados, pases, knock-ons
- Puntos: tries, conversiones, penales convertidos
- Formación fija: rucks, line-outs, scrums, patadas
- Autoevaluación del 1 al 10 y notas de qué mejorar

De ahí salen solas las métricas que importan: **% de efectividad de tackle**, **metros por carrera**,
puntos totales y la tendencia de tus notas partido a partido.

**Testeos físicos**
- Bronco test (5 × 20-40-60 m, 1200 m en total)
- Sprints de 10 m y 40 m, test 5-0-5
- Yo-Yo IR1 y course navette
- Salto vertical, sentadilla y press de banca 1RM, dominadas
- Peso corporal

Cada test guarda su historial, marca tu **récord personal** con una estrella y dibuja la curva de
progreso. Los tests de tiempo se pueden cargar como `4:52.3` o directamente en segundos.

## Cómo usarla

Es HTML, CSS y JavaScript sin dependencias ni build. Alcanza con servir la carpeta:

```bash
python3 -m http.server 8000
```

Y abrir <http://localhost:8000>. Tiene que servirse por HTTP (no abriendo el archivo directo con
`file://`), porque usa módulos de JavaScript y un service worker.

**Para tenerla en el celular:** subí la carpeta a cualquier hosting estático gratis (GitHub Pages,
Netlify, Vercel), entrá desde el teléfono y elegí "Agregar a la pantalla de inicio".

## Dónde viven los datos

Todo se guarda en el `localStorage` del navegador de ese dispositivo. No hay servidor, no hay cuenta,
no sale nada a internet. La contra es que si borrás los datos del navegador o cambiás de teléfono,
se pierden: por eso está la sección **Datos → Descargar mis datos**, que baja un `.json` con todo.
Conviene hacerlo cada uno o dos meses y guardarlo en Drive. Ese mismo archivo se restaura desde
"Restaurar desde archivo".

## Estructura

```
index.html            Estructura de la app
css/styles.css        Estilos
js/app.js             Vistas, formularios y eventos
js/store.js           Datos: localStorage, puestos y métricas derivadas
js/tests.js           Catálogo de testeos y formato de valores
js/charts.js          Gráficos en SVG, sin librerías
sw.js                 Service worker (funcionamiento offline)
manifest.webmanifest  Metadatos para instalarla como app
```

## Ideas para más adelante

- Sincronización entre dispositivos con Supabase, sin rehacer la app
- Filtro por temporada y comparación entre torneos
- Exportar un resumen en PDF para mostrarle al entrenador
- Registro de entrenamientos con RPE para seguir la carga semanal
