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

// --- F1-06: configuración del negocio ---

/**
 * Reglas del negocio (`GET /api/admin/configuracion/reglas`). Minutos, horas y días según el
 * nombre; `adelantoMonto` en soles con 2 decimales. `zonaHoraria` es solo de lectura.
 */
export interface ReglasNegocio {
  zonaHoraria: string;
  intervaloInicioMin: number;
  margenMin: number;
  anticipacionMin: number;
  diasMaxAdelante: number;
  adelantoMonto: number;
  minutosParaPagar: number;
  horasParaValidar: number;
  horasLimiteCancelar: number;
  toleranciaNoAsistioMin: number;
  maxCitasActivas: number;
}

/** Cuerpo de `PUT /api/admin/configuracion/reglas`: todas las reglas, sin la zona horaria. */
export type ReglasNegocioPeticion = Omit<ReglasNegocio, 'zonaHoraria'>;

/** Día ISO de la semana: 1 = lunes ... 7 = domingo. */
export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Un día abierto con un solo tramo; horas `HH:mm` de Lima. */
export interface DiaHorario {
  diaSemana: DiaSemana;
  abre: string;
  cierra: string;
}

/**
 * Horario semanal (`GET`/`PUT /api/admin/configuracion/horario`): solo los días abiertos;
 * un día que no está en la lista está cerrado.
 */
export interface HorarioSemanal {
  dias: DiaHorario[];
}

/** Feriado de día completo; `fecha` en `yyyy-MM-dd`. */
export interface Feriado {
  id: string;
  fecha: string;
  descripcion: string;
}

/** Cuerpo de `POST /api/admin/configuracion/feriados`. */
export interface FeriadoPeticion {
  fecha: string;
  descripcion: string;
}

/**
 * `GET /api/publico/configuracion` (sin sesión): lo que necesita la reserva.
 * `feriados`: de hoy hasta el último día reservable. Aún sin pantalla (la usará la reserva).
 */
export interface ConfiguracionPublica {
  zonaHoraria: string;
  intervaloInicioMin: number;
  anticipacionMin: number;
  diasMaxAdelante: number;
  adelantoMonto: number;
  minutosParaPagar: number;
  horasParaValidar: number;
  horasLimiteCancelar: number;
  maxCitasActivas: number;
  horario: DiaHorario[];
  feriados: Feriado[];
}

// --- F1-07: auditoría ---

/** Respuesta paginada de la API (`?pagina=0&tamano=20`); `pagina` empieza en 0. */
export interface Pagina<T> {
  contenido: T[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  /** 0 si no hay elementos. */
  totalPaginas: number;
}

/**
 * Un registro de `GET /api/admin/auditoria`. `fecha` es un instante ISO-8601 en UTC.
 * `usuarioId` es null para invitados, el sistema o usuarios borrados. Los valores son el JSON
 * guardado tal cual (null al crear o borrar): su forma depende de la entidad.
 */
export interface RegistroAuditoria {
  id: number;
  fecha: string;
  actor: string;
  usuarioId: string | null;
  entidad: string;
  etiquetaEntidad: string;
  entidadId: string;
  /** Código de la acción (p. ej. `CREAR`). Vendrán más: las etiquetas salen del catálogo. */
  accion: string;
  etiquetaAccion: string;
  valorAnterior: unknown;
  valorNuevo: unknown;
}

export interface OpcionCatalogo {
  codigo: string;
  etiqueta: string;
}

/**
 * Un campo de los valores guardados de una entidad auditada. `clave` es el nombre en el JSON (también
 * los de objetos anidados, p. ej. `diaSemana` dentro de `dias`). `valores`, solo en los enumerables:
 * valor guardado como texto (`String(valor)`) → etiqueta.
 */
export interface CampoAuditoria {
  clave: string;
  etiqueta: string;
  valores?: Record<string, string>;
}

/** Entidad auditada con las etiquetas de los campos de sus valores, en el orden en que se muestran. */
export interface EntidadCatalogo extends OpcionCatalogo {
  campos: CampoAuditoria[];
}

/**
 * `GET /api/admin/auditoria/catalogo`: opciones de los filtros, campos de cada entidad (para ver el
 * detalle con nombres legibles) y meses que se conservan.
 */
export interface CatalogoAuditoria {
  entidades: EntidadCatalogo[];
  acciones: OpcionCatalogo[];
  retencionMeses: number;
}

/**
 * Filtros de `GET /api/admin/auditoria` que usa la pantalla. Fechas `yyyy-MM-dd` (días de Lima,
 * ambas inclusive). Un filtro vacío no se envía.
 */
export interface FiltroAuditoria {
  entidad: string;
  accion: string;
  desde: string;
  hasta: string;
  pagina: number;
  tamano: number;
}

// --- F2-01: servicios ---

/** Un barbero para elegirlo en un servicio (`GET /api/admin/barberos`, también los inactivos). */
export interface BarberoResumen {
  id: string;
  nombre: string;
  activo: boolean;
}

/**
 * Por qué un servicio no se ofrece al reservar: está desactivado, ningún barbero activo lo realiza,
 * o ninguno de sus barberos activos tiene Yape. Lo decide el backend.
 */
export type MotivoNoSeOfrece = 'INACTIVO' | 'SIN_BARBEROS' | 'SIN_YAPE';

/** Un servicio para el admin (`/api/admin/servicios`). `precio` en soles; `barberos` por nombre. */
export interface Servicio {
  id: string;
  nombre: string;
  descripcion: string | null;
  duracionMin: number;
  precio: number;
  activo: boolean;
  seOfrece: boolean;
  /** Null si se ofrece. */
  motivoNoSeOfrece: MotivoNoSeOfrece | null;
  /** Incluye los barberos inactivos que siguen asignados. */
  barberos: BarberoResumen[];
}

/** Cuerpo para crear o editar un servicio: reemplaza todos los datos, salvo `activo`. */
export interface ServicioPeticion {
  nombre: string;
  descripcion: string | null;
  duracionMin: number;
  precio: number;
  barberoIds: string[];
}
