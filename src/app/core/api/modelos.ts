/** Tipos de los cuerpos que intercambia el frontend con barberia-api. */

export type Rol = 'CLIENTE' | 'BARBERO' | 'ADMIN';

/** Respuesta de `GET /api/yo` y parte de la sesión. */
export interface Usuario {
  id: string;
  email: string;
  /** Null si la cuenta no tiene ficha de cliente (hoy, admins y barberos). */
  nombre: string | null;
  roles: Rol[];
  verificado: boolean;
}

/** Respuesta de login, registro y renovación. `expiraEn` es ISO-8601 en UTC. */
export interface SesionRespuesta {
  token: string;
  expiraEn: string;
  usuario: Usuario;
}

export interface LoginPeticion {
  email: string;
  contrasena: string;
}

export interface RegistroPeticion {
  nombre: string;
  email: string;
  telefono: string;
  contrasena: string;
  /** `yyyy-MM-dd`; opcional. */
  fechaNacimiento: string | null;
  aceptaPrivacidad: boolean;
  aceptaMarketing: boolean;
}

/** F1-05: cuerpo de `POST /api/publico/auth/recuperar-contrasena`. */
export interface RecuperarContrasenaPeticion {
  email: string;
}

/** F1-05: cuerpo de `POST /api/publico/auth/restablecer-contrasena` (responde 204). */
export interface RestablecerContrasenaPeticion {
  token: string;
  contrasena: string;
}

/** Respuesta con solo un mensaje para mostrar al usuario. */
export interface MensajeRespuesta {
  mensaje: string;
}

/** Error de validación de un campo; `campo` es null si el error es de todo el objeto. */
export interface ErrorCampo {
  campo: string | null;
  mensaje: string;
}

/** Formato de error del backend (RFC 9457, Problem Details). */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  /** Solo en los 400 de validación. */
  errores?: ErrorCampo[];
}
