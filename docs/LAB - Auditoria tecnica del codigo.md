---
tipo: LAB
tema: Auditoría técnica del código
proyecto: Samjoko Web Clipper
version: 1.1
estado: activo
fecha: 2026-12-15
version_auditada: 0.4.8
descripcion: Auditoría técnica integral del código (fallos, rendimiento, escalabilidad, arquitectura, pruebas, seguridad y repositorio). Documento de trabajo, igual que el LAB de brainstorming: cuando sus hallazgos se integren en el Roadmap pasará a `estado: archivado`.
---

# LAB - Auditoría técnica del código

> [!summary] Resumen
> Revisión línea a línea de todo el código fuente de la versión 0.4.8 (≈ 6.200 líneas de JS/HTML/CSS propios, sin contar `dist-firefox/`). Las pruebas automatizadas actuales **pasan** (11/11 fixtures, reescaneo y ajuste de línea), pero cubren solo una parte del extractor. Se han encontrado **30 fallos (C1–C30)**, **5 problemas de rendimiento (P1–P5)**, **9 puntos de arquitectura/mantenibilidad (M1–M9)**, **4 de pruebas (T1–T4)**, **3 de seguridad/privacidad (S1–S3)** y **3 de repositorio (R1–R3)**. Los marcados con ✔ se han **reproducido** en Chrome headless; el resto proceden de leer el código y, cuando dependen del navegador, se marcan como *verificar*.
>
> Numeración: la auditoría de septiembre de 2026 usó `B1–B10`; esta usa prefijos nuevos para que no se mezclen.

---

## Escala de severidad

| Nivel | Criterio |
|-------|----------|
| **Alta** | Pérdida o corrupción visible del contenido capturado, paquete roto o fallo que afecta a cualquier usuario con frecuencia. |
| **Media** | Fallo en casos comunes pero no universales, incoherencias entre rutas de guardado o deuda que ya produce errores. |
| **Baja** | Casos límite, código muerto, estilo o riesgo latente sin impacto actual. |

---

## 1. Fallos funcionales (C)

### Alta

| ID | Hallazgo | Dónde | Evidencia / efecto | Propuesta |
|----|----------|-------|--------------------|-----------|
| **C1** | `dist-firefox/` y `dist-firefox.xpi` están **versionados** aunque `.gitignore` los excluye (se añadieron antes de la regla) y están **desfasados**: el manifest de `dist-firefox/` declara `detector-formulas.js`, pero ese fichero no existe en `dist-firefox/`. | `dist-firefox/manifest.json`, `.gitignore` | El paquete Firefox del repositorio declara un content script que no existe: Firefox rechaza o carga roto el complemento. Cualquiera que siga el README con el repo clonado obtiene un paquete roto. | Decidir política (ver D1). Recomendado: dejar de versionarlo (`git rm -r --cached`) y generarlo siempre con el script. |
| **C2** ✔ | El título se **trunca en el primer guion**, aunque no tenga espacios alrededor: la regex `\s*[-–\|]\s*.*$` admite cero espacios. | `nucleo-extraccion.js:233` | `Spider-Man: Homecoming review` → `Spider`. Afecta al H1, al `titulo` del frontmatter **y al nombre del archivo**. Igual con `COVID-19`, `e-mail`, `Wi-Fi`… | Exigir espacios (`\s+[-–—\|·:]\s+`), cortar solo el **último** segmento (donde suele ir el nombre del sitio) y contrastar con `og:title` / JSON-LD `headline`. |
| **C3** ✔ | Las **listas anidadas se aplanan** en una sola línea: `extraerInline(li)` recorre la sublista como si fuera texto. | `extractor-listas.js:14` | `<li>Uno<ul><li>Uno.a</li><li>Uno.b</li></ul></li>` → `- UnoUno.aUno.b`. Muy frecuente en documentación técnica y en Wikipedia. | Convertir las sublistas de forma recursiva con sangría (2 o 4 espacios por nivel) y excluirlas del texto inline del `li`. |
| **C6** ✔ | El **filtro de irrelevantes** busca subcadenas en las clases del elemento y de **4 ancestros**: `ad-` casa con `thread-`, `head-`, `load-`, `read-`; `ads` con `downloads`, `uploads`, `heads`; `share` con `shared`; `related` con `unrelated`… | `nucleo-extraccion.js:7` y `:39` | Se pierden **párrafos legítimos** sin aviso: `<div class="thread-content">` y `<div class="downloads">` descartan todo su contenido. Basta una clase de un contenedor para vaciar una sección entera. | Comparar por **tokens** de clase (separar por espacio, `-` y `_`) contra una lista exacta, y no heredar el veredicto más allá del primer contenedor semántico. Añadir fixtures de falsos positivos. |

### Media

| ID | Hallazgo | Dónde | Evidencia / efecto | Propuesta |
|----|----------|-------|--------------------|-----------|
| **C4** ✔ | El autor se busca en `meta[name="autor"]` en lugar del estándar `author`. | `nucleo-extraccion.js:355` | `<meta name="author" content="Ana">` → `autor: null`. Solo funciona si hay JSON-LD o `article:author`. | Buscar `author` (y mantener `autor` como alternativa). |
| **C5** ✔ | **Tablas**: (a) `rowspan > 2` en la primera columna se desalinea porque el primer bucle borra el contador sin descontarlo; (b) los rowspans de columnas finales no se consumen si la fila tiene menos celdas; (c) solo se lee el **primer `<tbody>`**; (d) `<tfoot>` se ignora; (e) `querySelectorAll('tr')` mezcla filas de tablas anidadas; (f) las celdas se convierten con `textContent`: se pierden enlaces, negritas, imágenes y fórmulas. | `extractor-tablas.js:23`, `:57`, `:74` | `rowspan="3"` → la tercera fila sale como `\| 3 \|  \|`. Un segundo `<tbody>` desaparece entero. | Reescribir la matriz de celdas con una rejilla de ocupación; recorrer `table.rows` (solo filas propias); celdas con `extraerInline` sin saltos de línea. |
| **C7** ✔ | **Código**: el lenguaje solo se lee del `<pre>`; highlight.js y Prism lo ponen en `<code class="language-x">`. Además, si el código contiene ```` ``` ````, la valla se rompe. | `extractor-codigo.js:13-22` | `<pre><code class="language-python">` → bloque sin lenguaje. | Mirar también el `<code>` hijo; usar una valla más larga que la secuencia de comillas invertidas más larga del contenido. |
| **C8** ✔ | **Citas**: un `<br>` dentro de la cita produce un salto **sin** el prefijo `> `, y la cita se corta. Tampoco se tratan `<pre>` ni listas anidadas dentro de la cita. | `extractor-citas.js:10` + `extractor-inline.js` | `<blockquote><p>Línea1<br>Línea2</p></blockquote>` → `> Línea1` / `Línea2` (fuera de la cita). | Prefijar cada línea resultante, no cada hijo. |
| **C9** ✔ | **No se escapa el Markdown**: texto con `*`, `_`, `[`, `#` o `>` a principio de línea se interpreta como formato; URLs con espacios o paréntesis y `alt`/texto de enlace con `]` rompen los enlaces. `<sub>`/`<sup>` se emiten como `~x~` / `^x^`: Obsidian **no** renderiza `^x^`, y otros visores GFM leen `~x~` como tachado. | `extractor-inline.js:58-79` | `Un *asterisco*` pasa como cursiva; `https://e.com/a_(b)` funciona por suerte, pero una URL con espacio no. | Escapar el texto plano (con cuidado de no ensuciarlo), envolver URLs problemáticas en `<…>` y decidir el formato de sub/sup (ver D5). |
| **C10** ✔ | **H1 duplicado**: se añade `# título de la página` y además se conserva el `<h1>` del artículo. Las fixtures lo dan por bueno. | `nucleo-extraccion.js:508`, `editor.js:187` | `# Spider` + `# Titulo` en todas las capturas de artículos. | Omitir el primer H1 del contenido si coincide (normalizado) con el título, o no emitir el título si el contenido ya empieza por H1 (ver D6). |
| **C11** ✔ | **Nombres de archivo**: se elimina todo lo que no sea `[a-z0-9áéíóúñü]`. | `base-datos.js:56` | `Café à la crème` → `SAM - café la crme`; un título en japonés, griego o cirílico → `SAM - captura` (y colisiones `-1`, `-2`…). También fuerza minúsculas y puede dejar un espacio final antes de `.md`. | Conservar letras y números Unicode (`\p{L}\p{N}`), eliminar solo los caracteres prohibidos por los sistemas de archivos (`<>:"/\|?*`, control), recortar puntos y espacios finales (ver D7). |
| **C12** | **Idioma mezclado**: el content script y el service worker usan `chrome.i18n` (idioma **del navegador**), mientras que la interfaz usa `traducir()` (idioma **de la configuración**). | `nucleo-extraccion.js:498-514`, `trabajador-fondo.js`, `editor.js:198` | Con el navegador en inglés y la extensión en castellano, la captura rápida escribe `Source:` / `## Links` y el editor `Fuente:` / `## Enlaces`: **mismo contenido, Markdown distinto**. Las notificaciones y los errores del SW salen en el idioma del navegador. Hay textos fijos en castellano: `ETIQUETAS_CAMPOS` (`opciones.js:20`), «palabras» y los `aria-label` del toast (`ventana.js:108-130`). | Pasar el idioma (o los textos de sección) en el mensaje `extraerMarkdown`; cargar el diccionario configurado también en el SW; mover los textos fijos a `_locales`. |
| **C13** | En el popup, el `finally` de `capturaRapida` **vuelve a habilitar** el botón que se acaba de deshabilitar mientras se editan notas. | `ventana.js:205` / `:219` | Se puede lanzar una segunda captura con el formulario de notas abierto, sustituyendo los datos pendientes. | Habilitarlo solo en las ramas de error o en `cancelarNotas`. |
| **C14** | **Subcarpeta ignorada en modo descarga** (Firefox): el atajo de teclado (`descargarArchivo` del SW) respeta la subcarpeta; el popup (`iniciarDescargaDirecta`) y el editor (`guardarPorDescarga`, `iniciarDescargaNativa`) no. | `trabajador-fondo.js:39`, `ventana.js:378`, `editor.js:588`, `:620` | Según cómo captures, el archivo acaba en un sitio u otro. | Un único servicio de guardado (ver M1). |
| **C15** | El botón **Descargar** del editor revoca la URL del blob justo después de `click()`. | `editor.js:628-629` | Puede abortar la descarga, sobre todo en Firefox. | Revocar con retardo, o usar la misma ruta que el resto (`chrome.downloads`). |
| **C16** | `chrome.sidePanel.open()` se llama **después** de un `await` (`chrome.windows.getCurrent()`), lo que puede hacer perder el gesto de usuario. | `ventana.js:226-228` | Error «may only be called in response to a user gesture» según la versión de Chrome. *Verificar.* | Obtener el `windowId` al cargar el popup y llamar a `open()` de forma síncrona en el `click`. |
| **C17** | **Permisos de la carpeta tras reiniciar** el navegador: el handle persistido vuelve a estado `prompt`; `verificarPermiso` llama a `requestPermission` desde el **service worker**, donde no hay gesto de usuario ni ventana. Si devuelve `denied`, el código **borra la carpeta guardada**. Además, `verificarDirectorio` responde `tieneCarpeta: true` sin consultar el permiso. | `base-datos.js:42-48`, `trabajador-fondo.js:147-152`, `:243-252` | El popup muestra la carpeta en verde y el guardado falla; en el peor caso hay que volver a elegir la carpeta tras cada reinicio. *Verificar en Chrome estable* (el comportamiento depende de los permisos persistentes de Chrome 122+). | `queryPermission` en `verificarDirectorio`; pedir el permiso desde la página (popup/editor/opciones, con gesto) y no borrar nunca el handle por un `prompt`. |
| **C18** | **Carrera del token de sesión**: el SW regenera el token cada vez que arranca. Si se duerme entre la lectura del token (página) y el envío del mensaje, el mensaje se **descarta sin responder**. | `trabajador-fondo.js:124-128`, `:199-205` | `sendMessage` resuelve `undefined` y `resultado.error` lanza `TypeError` → toast «Error: Cannot read properties of undefined». Más en general: todo mensaje filtrado se queda sin respuesta. | Responder siempre con un error explícito y revisar si el token aporta algo (ver M3). |
| **C30** | Las **notas personales** (textarea multilínea) y la descripción se escriben en YAML entre comillas dobles sin escapar `\n`: YAML **pliega** los saltos de línea simples en espacios. | `base-datos.js:70` | Las notas de varias líneas llegan a Obsidian en una sola línea. | Escapar `\n`, `\t` y caracteres de control, o usar bloque literal (`\|`). |

### Baja

| ID | Hallazgo | Dónde | Propuesta |
|----|----------|-------|-----------|
| **C19** | `esPaginaInterna` solo reconoce `chrome-extension:` y compara el host con `runtime.id`; en Firefox el origen es `moz-extension://<UUID>`. Hoy no rompe nada porque Firefox guarda por descarga, pero es una trampa. Lo mismo en `editor.js:441`. | `trabajador-fondo.js:114` | Comparar con `new URL(chrome.runtime.getURL('')).origin`. |
| **C20** | Los handlers `async` de configuración del SW no capturan errores → la página espera una respuesta que nunca llega. | `trabajador-fondo.js:274-296` | `try/catch` y respuesta `{ error }`. |
| **C21** | `TAMANO_MAXIMO_CONFIG = 10240`, pero el límite de `storage.sync` por clave es **8192**; `validarConfiguracion` acepta claves desconocidas; `idioma` y `tema` no se validan contra una lista (y `idioma` acaba en la ruta de `fetch('_locales/…')`). | `configuracion.js:41`, `:73` | Lista blanca de valores y límite real. |
| **C22** | Fecha de publicación con formato incoherente: JSON-LD y `<time>` se recortan a `AAAA-MM-DD`; `article:published_time` se deja en ISO completo. | `nucleo-extraccion.js:291` | Normalizar siempre. |
| **C23** | `heuristicaIdioma`: el diccionario español va sin tildes y `replace(/[^a-z]/g,'')` elimina las letras acentuadas (`también` → `tambin`, no casa); claves duplicadas; los diccionarios se recrean en cada llamada. | `nucleo-extraccion.js:192` | Normalizar con `normalize('NFD')` y sacar los diccionarios fuera. |
| **C24** | El texto plano de reserva de los iframes selecciona `div` **y** sus descendientes (`p`, `li`…): el texto sale repetido. | `extractor-iframes.js:43` | Seleccionar solo hojas de bloque. |
| **C25** | `fusionarResultados` concatena etiquetas con duplicados. | `nucleo-extraccion.js:739` | Deduplicar. |
| **C26** | `editor.html` no cierra `<div id="barraAcciones">`; el popup tiene la indentación rota en `actualizarInfoCarpeta` y envía `verificarDirectorio` hasta tres veces al abrir. | `editor.html:80`, `ventana.js:63-90` | Limpiar. |
| **C27** | `innerHTML` con el **nombre de la carpeta** (dato no controlado por el código) y SVG con `style="…"` en línea. | `ventana.js:80`, `:336` | Crear el SVG con DOM y el texto con `textContent`; estilos a CSS. |
| **C28** | La vista previa del editor no se actualiza al escribir notas o etiquetas (no hay listener `input`): la previa no coincide con lo que se guarda. | `editor.js` | Listener `input` con *debounce*. |
| **C29** | Si `sendMessage` falla por otra causa (p. ej. la página aún carga), se reinyectan los 11 scripts y se **duplica** el listener de `extractor-contenido.js`. | `extractor-contenido.js:1` | Guardia de carga única. |

---

## 2. Rendimiento y escalabilidad (P)

| ID | Sev. | Hallazgo | Propuesta |
|----|------|----------|-----------|
| **P1** | Alta | Los **11 scripts de extracción (~1.600 líneas) se inyectan en todas las páginas** que visita el usuario (`content_scripts` con `<all_urls>`), aunque se usen pocas veces. Coste de CPU y memoria en cada pestaña, más superficie expuesta, y es el permiso que más alarma en las revisiones de tienda. El código **ya** tiene la inyección bajo demanda (`scripting.executeScript`) como alternativa. | Quitar `content_scripts` e inyectar siempre bajo demanda. Valorar sustituir `host_permissions: <all_urls>` por `activeTab` (ver D2: afecta al reescaneo del panel lateral en otras pestañas). |
| **P2** | Media | `detectarRaizContenido` se ejecuta **dos veces** por captura (`extraer` y `extraerMetadatos → extraerTextoCuerpo`), y su modo de reserva es **O(n²)**: por cada `div`/`section` calcula `textContent` y cuatro `querySelectorAll` sobre su subárbol. En páginas grandes sin `<article>`/`<main>` (foros, SPA) puede bloquear la pestaña durante segundos. | Calcularlo una vez y pasarlo; puntuación ascendente en un solo recorrido. |
| **P3** | Baja | `tienePatronIrrelevante` concatena clases de 4 ancestros y ejecuta una regex por elemento; `tieneAncestroProcesado` sube hasta la raíz por cada elemento (O(n·profundidad)). | Caché por nodo; saltar subárboles ya procesados con `TreeWalker`. |
| **P4** | Baja | Editor: cada clic en un checkbox regenera el Markdown **dos veces** (`actualizarPrevia` + `actualizarEstadisticas`) y aplica el ajuste de línea; «seleccionar todo», filtros y arrastre reconstruyen todo el DOM. Se nota con 1.000+ bloques (Wikipedia larga). | Generar una vez por cambio, *debounce* y actualización incremental. |
| **P5** | Baja | La respuesta del content script envía `markdown`, `bloques` y `enlaces` siempre; la captura rápida solo usa `markdown` y `metadata`. | Pedir solo lo necesario. |

---

## 3. Arquitectura y mantenibilidad (M)

| ID | Sev. | Hallazgo | Propuesta |
|----|------|----------|-----------|
| **M1** | Alta | **Lógica duplicada** que ya produce incoherencias (C12, C14, C15): ensamblado del Markdown en 4 sitios (`ensamblarMarkdown`, `fusionarResultados`, `regenerarMarkdown` y `construirMarkdownDesdeCero` del editor, este último **código muerto**); frontmatter + ajuste de línea en SW, popup ×2 y editor; descarga por blob en 4 sitios; `mostrarToast` ×3; inyectar-y-enviar ×3; parseo de etiquetas ×4. | Módulos compartidos: ensamblador de Markdown, servicio de guardado (FSA/descarga, una sola implementación en el SW), toasts. |
| **M2** | Media | `base-datos.js` es un cajón de sastre: IndexedDB + nombre de archivo + YAML + ajuste de línea + nombres únicos. El nombre no dice lo que contiene. | Dividir (`almacen-directorio.js`, `generador-frontmatter.js`, `nombres-archivo.js`, `formato-texto.js`…). |
| **M3** | Media | **Modelo de seguridad de mensajes incoherente**: `ACCIONES_SENSIBLES` + token, pero las opciones llaman directamente a `guardarConfiguracion()` y `guardarDirectorio()` sin pasar por el SW, así que esas comprobaciones nunca se ejercen. `esRemitenteExtension` + comprobación del origen ya excluyen a otras extensiones y a los content scripts; el token solo añade la carrera de C18. | Simplificar: comprobar el origen del remitente y eliminar el token (ver D3). |
| **M4** | Media | Estilos mezclados (`var`/`let`/`const`, callbacks/promesas, propiedades «expando» como `zonaNotas._datosPendientes`) y **sin linter**. | ESLint solo en desarrollo, sin afectar a producción (ver D8). |
| **M5** | Media | Estado global mutable en el espacio de nombres (`ns.baseExtraccion`, `ns.opcionesExtraccion`, `ns.CONFIG`) que se guarda y restaura a mano para los iframes: frágil ante reentradas. | Pasar un objeto de contexto explícito. |
| **M6** | Baja | **Código muerto**: `construirMarkdownDesdeCero` (editor), `enlacesPagina`, limpieza de `data-bloque-procesado` (heredada, ya no hace falta), banderas `CONFIG.esActivo`/`debeFiltrarCalidad` nunca cambiadas, 6 claves i18n sin uso (`barraProgresoVerificando`, `botonCapturaRevisionTitulo`, `botonCapturar`, `descripcionSubcarpeta`, `enlaceOpciones`, `mensajeCapturaExitosa`). | Eliminar. |
| **M7** | Baja | **Reglas de nombres incumplidas**: `actualizar_extension.ps1` (snake_case), abreviaturas (`db`, `el`, `ext`, `idx`, `fp`, `b`, `p`, `r`), identificadores en inglés (`metadata`, `tags`) y tipos de bloque en inglés (`heading`, `text`, `list`, `code`, `table`, `links`, `other`), que forman parte del contrato con las pruebas. | Renombrar por fases (ver D9). |
| **M8** | Baja | La transformación del manifest para Firefox está **duplicada** en `.sh` (Python y jq) y `.ps1`: tres implementaciones del mismo cambio. | Una sola fuente (p. ej. un `manifest-firefox.json` de parche fusionado por ambos scripts). |
| **M9** | Baja | El panel lateral no se entera del cambio de pestaña: muestra el contenido anterior hasta que se pulsa reescanear. El popup pierde la captura pendiente si se cierra (pierde el foco). | `tabs.onActivated` + aviso; guardar el estado pendiente en `storage.session`. |

---

## 4. Pruebas (T)

| ID | Sev. | Hallazgo | Propuesta |
|----|------|----------|-----------|
| **T1** | Media | `ejecutar-pruebas.sh` solo busca binarios de Linux (`google-chrome`, `chromium`…): **en Windows no encuentra Chrome**. Para esta auditoría se lanzó a mano con la ruta de Chrome. | Detectar las rutas de Windows/macOS o añadir `ejecutar-pruebas.ps1`. |
| **T2** | Media | La cobertura se limita a 11 fixtures del extractor, reescaneo y ajuste de línea. No hay pruebas de frontmatter/YAML, nombres de archivo, `validarConfiguracion`, `limpiarUrl`, metadatos (título/autor/fecha), tablas complejas, listas anidadas ni fusión de iframes. Los fallos C2–C8 habrían salido con una fixture cada uno. | Escribir primero una fixture que reproduzca cada fallo y luego corregirlo. |
| **T3** | Baja | Las fixtures consagran comportamientos discutibles (doble H1, `~2~`/`^10^`). | Revisarlas tras las decisiones de D5 y D6. |
| **T4** | Baja | Sin integración continua. | GitHub Actions con Chrome headless (ver D8). |

---

## 5. Seguridad y privacidad (S)

| ID | Sev. | Hallazgo | Propuesta |
|----|------|----------|-----------|
| **S1** | Media | La comprobación de actualización hace un `fetch` diario a `raw.githubusercontent.com` (GitHub ve la IP y el uso) y no comprueba `respuesta.ok`. | Declararlo en la política de privacidad (fase de documentación) y validar la respuesta. Valorar hacerlo opcional. |
| **S2** | Baja | `actualizar_extension.ps1` hace `git reset --hard origin/main` (y `git clean -fd` opcional) tras una única confirmación genérica: si se ejecuta en una copia de desarrollo, se pierde el trabajo local. | Negarse si `git status` no está limpio. |
| **S3** | Baja | Los enlaces filtran `javascript:` pero no `vbscript:` ni `data:` (las imágenes sí). | Lista común de esquemas permitidos (`http`, `https`, `mailto`). |

---

## 6. Repositorio (R)

| ID | Sev. | Hallazgo | Propuesta |
|----|------|----------|-----------|
| **R1** | Alta | Ver **C1** (`dist-firefox/` versionado y roto). | D1. |
| **R2** | Baja | Ficheros de otras herramientas de IA en el repositorio: `.freebuff/project-id`, `.opencode/themes/*.json`, `tui.json`. | Decidir si forman parte del proyecto (ver D10). |
| **R3** | Baja | La versión vive en `manifest.json` y se duplica en `dist-firefox/manifest.json` (si se sigue versionando). | Se resuelve con C1. |

---

## 7. Lo que está bien (para no romperlo)

- Arquitectura de extractores por registro (`registrarExtractor`): fácil de ampliar.
- Lista de scripts de extracción con fuente única en el manifest (B4) y criterio FSA único (B5).
- Sin dependencias externas, CSP estricta, sin `eval`.
- Tematización con variables CSS bien respetada: solo un color fijo (`ventana.css:63`, sombra `rgba`).
- Claves i18n completas y simétricas entre `es` y `en`.
- Harness de pruebas sin dependencias, con comprobación de doble extracción.

---

## 8. Decisiones (ronda de P&R del 2026-12-15)

Todas las preguntas se han resuelto con el usuario. Estas decisiones mandan sobre las propuestas de las tablas anteriores.

| # | Tema | Decisión | Afecta a |
|---|------|----------|----------|
| D1 | `dist-firefox/` y `dist-firefox.xpi` | **Dejar de versionarlos.** El usuario lanza `git rm -r --cached dist-firefox dist-firefox.xpi`; se generan siempre con el script de empaquetado y, si se reparte el `.xpi`, se adjunta a una *release* de GitHub. | C1, R1, R3, README, GUIA Firefox |
| D2 | Permisos | **Quitar `content_scripts`** del manifest e inyectar siempre bajo demanda. **Se mantiene `host_permissions: <all_urls>`** para que el panel lateral pueda reescanear cualquier pestaña sin volver a pulsar el icono. La lista de scripts sigue teniendo una única fuente (hoy el manifest; habrá que moverla a un módulo compartido). | P1, B4 |
| D3 | Token de sesión | **Eliminarlo.** Se sustituye por una comprobación de origen válida en Chrome y Firefox (`chrome.runtime.getURL('')`), y todo mensaje rechazado responde con un error explícito. | M3, C18, C19 |
| D4 | Forma de trabajo | **Lotes pequeños**: cada lote = una prueba que reproduce el fallo + la corrección + un commit que lanza el usuario (el asistente proporciona el mensaje y los comandos). | Todas las fases |
| D5 | Sub/superíndices | **HTML `<sub>` / `<sup>`** en lugar de `~x~` / `^x^`. | C9, T3, fixtures |
| D6 | H1 duplicado | **Emitir siempre el título** de la página y **omitir el primer H1 del contenido** cuando coincida con él (comparación normalizada: sin mayúsculas, espacios ni signos). | C10, T3, fixtures |
| D7 | Nombres de archivo | **Prefijo `SAM - ` + Unicode**, respetando mayúsculas (`SAM - Café à la crème.md`); solo se eliminan los caracteres prohibidos por los sistemas de archivos y los de control, y se recortan puntos y espacios finales. | C11 |
| D8 | Herramientas de desarrollo | **Se permiten ESLint y GitHub Actions** exclusivamente en desarrollo (no forman parte del paquete de la extensión). Recogido como excepción en `AGENTS.md`. | M4, T4, AGENTS |
| D9 | Renombrado | **Todo**, incluidos los tipos de bloque (`heading` → `encabezado`, `text` → `parrafo`…), `metadata`/`tags` y `actualizar_extension.ps1` (→ kebab-case, actualizando `actualizar.bat`). Se hace en un **lote propio** al final de la fase de limpieza, actualizando también las pruebas. | M7 |
| D10 | Ficheros de otras IA | **Se mantienen solo los temas** `.opencode/themes/*.json`. `.freebuff/` y `tui.json` salen del repositorio (el usuario lanza `git rm --cached`) y se añaden a `.gitignore`. | R2 |
| D11 | `META - Guideline oficial.md` | **Copia fiel**: es común con la bóveda Vivero y no se toca. `AGENTS.md` resume solo lo que aplica al proyecto (tabla de prefijos). | Fase de documentación |
| D12 | Documentos cerrados | **Mover a `docs/archivo/`** los documentos archivados o congelados (LAB de brainstorming, LOG de fases, CHK de Chrome Web Store y, cuando se integre en el Roadmap, este LAB). Conservan nombre y frontmatter; `AGENTS.md` y el índice apuntan solo a lo vigente. | Fase de documentación |

---

## 9. Plan de trabajo

| Fase | Contenido | Estado |
|------|-----------|--------|
| 0 | Auditoría del código (este documento) | ✅ |
| 1 | Ronda de preguntas y respuestas (§8) | ✅ |
| 2 | Red de seguridad: pruebas ejecutables en Windows (T1) y pruebas que reproducen C2–C11 antes de corregir | Pendiente |
| 3 | Fallos de severidad alta y media, en lotes pequeños (D4) | Pendiente |
| 4 | Arquitectura y rendimiento: módulos compartidos (M1, M2), mensajería sin token (D3), inyección bajo demanda (D2), P2 | Pendiente |
| 5 | Fallos bajos, código muerto (M6), ESLint y GitHub Actions (D8) y lote de renombrado (D9) | Pendiente |
| 6 | Documentación: contraste docs ↔ código, consolidación, `docs/archivo/` (D12), optimización de `AGENTS.md`, integración de los hallazgos en el Roadmap | Pendiente |
| 7 | Ronda final de P&R y subida de versión | Pendiente |
