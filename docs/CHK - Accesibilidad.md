---
tipo: CHK
tema: Accesibilidad
proyecto: Samjoko Web Clipper
version: 1.5
estado: congelado
fecha: 2026-10-29
---

# CHK - Accesibilidad

Checklist verificable de accesibilidad para Samjoko Web Clipper. Basada en WCAG 2.1 nivel AA.

> [!warning] Estado (2026-10-29): congelado
> La distribución actual es local, en **modo desarrollador** (Chrome y Firefox), para compañeros y amistades desarrolladores. La auditoría integral de accesibilidad se aplaza mientras se consolida la estabilidad; este CHK queda **congelado indefinidamente** y se reabre si cambia el alcance o se prioriza expresamente. El detalle sigue siendo la fuente única de verdad de la Fase 4.5 del Roadmap.

> [!info] Fuente única de verdad
> Este documento es el detalle verificable de la **Fase 4.5** de [`PROY - Roadmap.md`](PROY%20-%20Roadmap.md). Los estados se marcan aquí; el Roadmap solo enlaza.

## Estructura semántica

- [x] **Popup**: `<header>` + `<main>` + `<nav>` correctos
- [x] **Opciones**: `<main>` con `<section>`s, `<footer>`, `<h1>` + `<h3>` jerarquía correcta
- [x] **Editor**: `<header>` + `<main>` + `<h1>` + `<h2>` jerarquía correcta
- [x] **Onboarding**: `role="dialog"`, `aria-modal="true"`, foco inicial gestionado
- [x] **Landmarks**: `<nav>` con `aria-label` dinámico
- [x] **Idioma**: `lang` en `<html>` se actualiza al cambiar idioma (popup, opciones, editor)

## Teclado

- [ ] **Popup**: Tab recorre header, 3 botones, info carpeta, notas, acciones notas
- [ ] **Opciones**: Tab recorre selectores, input, botones, checkboxes, footer
- [ ] **Editor**: Tab recorre reescanear, metadatos, botón seleccionar, bloques, acciones
- [x] **Onboarding**: Tab cíclico dentro del diálogo, sin escapes
- [ ] **Focus visible**: todos los elementos interactivos tienen `:focus-visible`
- [x] **Atajos documentados**: Ctrl+Shift+K y Ctrl+Shift+S visibles en opciones y popup

## Lectores de pantalla

- [x] **SVG decorativos**: `aria-hidden="true"` en todos los iconos decorativos
- [x] **Botones funcionales**: todos con `aria-label` descriptivo
- [x] **Formularios**: todos `<input>`/`<select>`/`<textarea>` con `<label for="...">`
- [x] **Toasts**: `#zonaToast` con `aria-live="polite"`
- [x] **Barra progreso**: `role="progressbar"` + `aria-live="polite"`
- [x] **Info carpeta**: `role="status"` para anunciar cambios dinámicos
- [x] **Onboarding**: `aria-describedby` vinculado a la descripción del paso
- [x] **Select all toggle**: `aria-pressed` dinámico
- [x] **Toasts expandibles**: `aria-expanded` cuando el toast admite desplegar contenido (2026-09-28: `role="button"`, `tabindex`, activación con Enter/Espacio y `aria-expanded` dinámico en `ventana-emergente/ventana.js`; foco visible en `ventana.css`)
- [ ] **Bloques del editor**: `aria-checked` sincronizado con el checkbox visual

## Contraste y color

- [ ] **Tema Samjoko (oscuro)**: verificar ratio 4.5:1 texto normal, 3:1 texto grande
- [ ] **Tema Vivero (claro)**: verificar ratio 4.5:1
- [ ] **Tema Nautilus (cálido)**: verificar ratio 4.5:1
- [ ] **Tema Akkoro (cyberpunk)**: verificar ratio 4.5:1
- [ ] **Estados hover/focus/active/disabled**: mantener contraste suficiente
- [ ] **Independencia del color**: info carpeta usa icono + texto + color (no solo color)

## Zoom y escalado

- [ ] **Popup**: funciona a 200% sin recortes
- [ ] **Opciones**: cuadrícula responsive se adapta
- [ ] **Editor**: reflujo correcto a 200%

## Pruebas manuales

- [ ] **Flujo completo con NVDA/VoiceOver**: abrir popup → capturar → revisar editor → guardar
- [ ] **Solo teclado**: completar todas las acciones sin ratón
- [ ] **Cambio de idioma**: verificar que `lang` y traducciones se actualizan
