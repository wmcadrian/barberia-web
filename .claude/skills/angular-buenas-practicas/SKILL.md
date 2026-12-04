---
name: angular-buenas-practicas
description: Buenas prácticas de Angular 22 para barberia-web (componentes standalone, signals, formularios, plantillas, servicios). Úsalo al crear o modificar cualquier componente, servicio o ruta.
---

# Buenas prácticas Angular

Basado en la guía oficial de Angular para desarrollo con IA (angular.dev/ai/develop-with-ai),
adaptado a este proyecto.

## TypeScript
- Modo estricto. Inferir tipos cuando son obvios.
- Prohibido `any`; usar `unknown` y acotar.
- Tipos de la API en `core/api/modelos.ts` (o generados desde OpenAPI cuando exista).

## Componentes
- Standalone (no escribir `standalone: true`, es el valor por defecto).
- No declarar `OnPush`: es el valor por defecto en v22.
- `input()`, `output()` y `model()` en lugar de `@Input`/`@Output`.
- Pequeños y con una sola responsabilidad. Plantilla en línea si es corta; si no, `.html` aparte.
- Bindings de host en `host: {}`, no `@HostBinding`/`@HostListener`.
- Bindings `[class.x]` y `[style.x]`, no `ngClass`/`ngStyle`.
- No importar `CommonModule`: importar solo lo que usa la plantilla.
- Imágenes estáticas con `NgOptimizedImage`.

## Estado
- Signals para el estado local; `computed()` para lo derivado; `linkedSignal()` si depende de
  varias fuentes que deben mantenerse sincronizadas.
- Cambiar estado con `set()` o `update()`, nunca mutando objetos.
- Estado compartido de una feature en un servicio de esa feature con signals. Sin NgRx.

## Plantillas
- Control de flujo nativo: `@if`, `@for` (con `track`), `@switch`, `@defer` para lo pesado.
- Sin lógica compleja en la plantilla: moverla a `computed()`.
- Observables con `async` pipe o convertidos con `toSignal()`.

## Formularios
- Signal Forms (`@angular/forms/signals`) para formularios nuevos; si no aplica, Reactive Forms.
- Mensajes de validación en español, iguales a las reglas del backend (ej. celular `^9\d{8}$`).

## Servicios
- Una responsabilidad por servicio.
- Singletons nuevos con `@Service()`; inyección con `inject()`, no por constructor.

## Rutas
- Cada feature se carga de forma diferida (`loadChildren` / `loadComponent`).
- Rutas protegidas con los guards de `core/` según el rol.

## Accesibilidad
- Debe pasar AXE y cumplir WCAG AA: foco visible y bien manejado, contraste, ARIA donde haga falta.
- Todo control con etiqueta; nada que dependa solo del color.
