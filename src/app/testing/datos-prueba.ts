import { ReglasNegocio, Servicio, SesionRespuesta, Usuario } from '../core/api/modelos';

/** Datos de prueba compartidos por los specs (solo pruebas: no se importa desde la app). */
export const USUARIO_PRUEBA: Usuario = {
  id: '6b1f6c1e-1111-4a4a-9c9c-000000000001',
  email: 'ana@correo.pe',
  nombre: 'Ana Pérez',
  roles: ['CLIENTE'],
  verificado: false,
};

export function sesionPrueba(
  token: string,
  minutos = 15,
  usuario = USUARIO_PRUEBA,
): SesionRespuesta {
  return {
    token,
    expiraEn: new Date(Date.now() + minutos * 60_000).toISOString(),
    usuario,
  };
}

export const PROBLEMA_SESION_EXPIRADA = {
  type: 'about:blank',
  title: 'Unauthorized',
  status: 401,
  detail: 'Tu sesión expiró. Inicia sesión de nuevo.',
};

/** `detail` real de un 400 por JSON inválido (`ManejadorErrores.CUERPO_INVALIDO` del backend). */
export const CUERPO_INVALIDO =
  'El cuerpo de la petición no es un JSON válido o tiene valores con un tipo incorrecto';

/** F1-06: reglas por defecto de la barbería. */
export const REGLAS_PRUEBA: ReglasNegocio = {
  zonaHoraria: 'America/Lima',
  intervaloInicioMin: 30,
  margenMin: 10,
  anticipacionMin: 60,
  diasMaxAdelante: 30,
  adelantoMonto: 10,
  minutosParaPagar: 20,
  horasParaValidar: 2,
  horasLimiteCancelar: 24,
  toleranciaNoAsistioMin: 15,
  maxCitasActivas: 2,
};

/** F2-01: servicio activo que se ofrece, con un barbero activo y uno inactivo. */
export const SERVICIO_PRUEBA: Servicio = {
  id: 's-1',
  nombre: 'Corte clásico',
  descripcion: 'Incluye lavado',
  duracionMin: 30,
  precio: 25,
  activo: true,
  seOfrece: true,
  motivoNoSeOfrece: null,
  barberos: [
    { id: 'b-1', nombre: 'Ana', activo: true },
    { id: 'b-2', nombre: 'Luis', activo: false },
  ],
};
