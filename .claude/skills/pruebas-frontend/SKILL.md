---
name: pruebas-frontend
description: Cómo probar barberia-web con Vitest y las utilidades de Angular (componentes, servicios HTTP, guards). Úsalo al terminar una historia o corregir un error.
---

# Pruebas del frontend

## Herramientas
- Vitest (runner por defecto de Angular 22) con `TestBed`.
- HTTP: `provideHttpClient()` + `provideHttpClientTesting()` y `HttpTestingController`.
- Componentes Material: usar los `Harness` del CDK (`MatButtonHarness`, `MatInputHarness`)
  en lugar de buscar clases CSS internas.

## Qué probar en cada historia
- Servicios: la URL, el método y el cuerpo enviados, y cómo se transforma la respuesta.
- Páginas: lo que ve el usuario en cada estado (cargando, vacío, con datos, error) y las acciones.
- Formularios: cada validación de los criterios de aceptación.
- Guards e interceptor: acceso por rol y manejo de 401/403.

## Convenciones
- Archivo `*.spec.ts` junto al archivo probado.
- Descripciones en español: `it('muestra el error del servidor si el correo ya existe')`.
- Buscar elementos por texto o rol accesible, no por estructura del DOM.

## Comando
`npx ng test --watch=false`. El CI de GitHub corre pruebas y build en cada push.
