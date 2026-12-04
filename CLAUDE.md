# barberia-web

Frontend del sistema de reservas de una barbería (responsive, solo español).
Backend en otro repo: `barberia-api` (Spring Boot, API REST con JWT), en `C:\Users\USUARIO\IdeaProjects\barberia-api`.
Backlog con criterios de aceptación y estado de cada historia: `docs/backlog.md`.

## Stack
Angular 22 · TypeScript estricto · signals · Angular Material + CDK · Vitest · esbuild.

## Arquitectura: por funcionalidad, con carga diferida
```
src/app
├── core/       se usa una vez: sesión, interceptor del token, guards por rol, errores
├── shared/     componentes de presentación reutilizables
└── features/   una carpeta por área, cargada con loadChildren/loadComponent
    ├── reserva/      flujo público de reserva y pago
    ├── mi-reserva/   buscar por código, enlace de gestión
    ├── cuenta/       login, registro, mis citas
    ├── barbero/      agenda propia, validar pagos
    └── admin/        agenda general, barberos, configuración
```
- Una feature no importa nada de otra feature: lo compartido sube a `shared/` o `core/`.
- Las páginas (en `features/`) piden datos y deciden; los componentes de `shared/` solo reciben
  `input()` y emiten `output()`.

## Reglas que siempre aplican
- Textos de la interfaz en español. Nombres de archivos y clases en español (sin tildes):
  `reserva-pagina.ts`, `CitaService`.
- Toda historia se entrega con pruebas y con `ng test` y `ng build` en verde.
- Antes del commit de una historia: pasar el agente `revisor-historia`; si consume endpoints nuevos,
  también `verificador-contrato`. Luego marcar criterios y estado en `docs/backlog.md`
  (y en la copia de `barberia-api`).
- El diseño sigue el prototipo "Oscuro clásico".
- Commits: `F1-11: descripción corta`.

## Implementación automática de historias
Las historias se coordinan desde `barberia-api` con `/hu` (backend y frontend juntos). Desde este repo
también puedes trabajar a mano siguiendo estas reglas.

## Skills del proyecto
- `angular-buenas-practicas`: cómo escribir componentes, servicios, estado y plantillas.
- `ui-angular-material`: componentes visuales, tema y responsive.
- `consumo-api`: llamadas al backend, sesión, guards y errores.
- `pruebas-frontend`: qué y cómo probar.

## Comandos
- `npm start`: servidor local en http://localhost:4200 (la API en http://localhost:8080).
- `npx ng test --watch=false`: pruebas.
- `npm run build`: build de producción.
