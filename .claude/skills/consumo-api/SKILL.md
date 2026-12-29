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

## Sesión (core/sesion) — decisión vigente desde F1-03
- **Access token solo en memoria**: `SesionService` guarda token, expiración y usuario en signals.
  **Nunca** se usa `localStorage` ni `sessionStorage` para la sesión.
- **Refresh token en cookie httpOnly** (`/api/publico/auth`), que JavaScript no ve. Las llamadas a
  `/api/publico/auth/*` van con `withCredentials: true` (lo pone el interceptor).
- Al arrancar, `provideAppInitializer` llama a `restaurar()` (`POST /renovar`); un 401 deja la app
  sin sesión, sin reintento.
- **Renovación compartida**: `renovar()` devuelve una sola petición en curso (`shareReplay`) para el
  interceptor, el arranque y la renovación programada (60 s antes de `expiraEn`). Reutilizar un
  refresh token ya rotado revoca todas las sesiones, así que nunca hay dos renovaciones a la vez.
- **Entre pestañas**: la renovación corre bajo un Web Lock (`BloqueoEntrePestanas`). Si había sesión
  y `/renovar` da 401 (periodo de gracia por renovaciones cruzadas), se reintenta una vez tras volver
  a tomar el bloqueo. Timeout de 10 s por petición de renovación.
- Expone `usuario()`, `estaAutenticado()` y `tieneRol(rol)`.
- Si la sesión no se puede renovar: `sesionExpirada()` limpia, avisa una sola vez y lleva al login
  con `returnUrl`.

## Interceptor
- Agrega `Authorization: Bearer <token>` solo a peticiones hacia `apiUrl` y no a `/api/publico/**`.
- Errores: 401 → renovar una vez (compartido) y reintentar; si no se puede, `sesionExpirada()`;
  403 → aviso "No tienes permiso"; 0/5xx → aviso genérico.
  Para 400, 409 y 429 la página muestra el `detail` del Problem Details.
- 400 con `errores: [{campo, mensaje}]`: marcar cada campo del formulario
  (`erroresDelServidor`) y mostrar "Revisa los campos marcados."; si ningún campo coincide, el `detail`.

## Guards
- `autenticadoGuard` y `rolGuard(['ADMIN'])` funcionales (`CanMatchFn`), aplicados en las rutas
  de cada feature. Reflejan las reglas del backend:
  cliente → `/cuenta`, barbero → `/barbero` (también el admin), admin → `/admin`.
- El guard es comodidad de interfaz: la seguridad real la aplica el backend.
