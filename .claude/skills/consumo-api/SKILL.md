---
name: consumo-api
description: Cómo barberia-web se comunica con barberia-api (HttpClient, sesión JWT, interceptor, guards por rol, manejo de errores). Úsalo al crear servicios que llaman al backend o rutas protegidas.
---

# Consumo de la API

## Configuración
- URL base en `src/environments` (`apiUrl`), nunca escrita en los servicios.
- `provideHttpClient(withFetch(), withInterceptors([...]))` en `app.config.ts`.

## Servicios de datos
- Un servicio por recurso dentro de su feature (`features/reserva/reserva-api.ts`).
- Métodos que devuelven `Observable<T>` tipado; o `httpResource()` cuando la página solo lee datos
  que dependen de signals.
- Sin `subscribe` anidados: componer con operadores RxJS o pasar a signals.

## Sesión (core/sesion)
- `SesionService` guarda token, expiración y usuario en signals; persiste en `localStorage`.
- Expone `usuario()`, `estaAutenticado()` y `tieneRol(rol)`.
- Al expirar el token o recibir 401: cerrar sesión y llevar al login con `returnUrl`.

## Interceptor
- Agrega `Authorization: Bearer <token>` solo a peticiones hacia `apiUrl` y no a `/api/publico/**`.
- Errores: 401 → cerrar sesión; 403 → aviso "No tienes permiso"; 0/5xx → aviso genérico.
  Para 400 y 409 la página muestra el `detail` del Problem Details.

## Guards
- `autenticadoGuard` y `rolGuard(['ADMIN'])` funcionales (`CanMatchFn`), aplicados en las rutas
  de cada feature. Reflejan las reglas del backend:
  cliente → `/cuenta`, barbero → `/barbero` (también el admin), admin → `/admin`.
- El guard es comodidad de interfaz: la seguridad real la aplica el backend.
