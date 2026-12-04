# barberia-web

Frontend del sistema de reservas de la barbería, en Angular 22. El backend vive en otro repositorio: `barberia-api` (Spring Boot).

- Requisitos: documento "Sistema de Barbería — Documento de Requisitos"
- Prototipo navegable: https://claude.ai/artifact/8cVYxD66yDDRqHk6DSfCt7
- Backlog y seguimiento: hoja "Barbería — Plan de implementación"

## Requisitos para desarrollar

- Node.js 22 y npm
- `barberia-api` corriendo en http://localhost:8080 para las pantallas que llaman a la API

## Primer arranque

```bash
npm install
npm start          # http://localhost:4200
```

## Pruebas y build

```bash
npx ng test --watch=false
npm run build      # sale en dist/barberia-web
```

## CI

`.github/workflows/ci.yml` ejecuta pruebas y build en GitHub Actions.
