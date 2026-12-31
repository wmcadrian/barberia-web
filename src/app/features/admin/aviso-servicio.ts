import { MotivoNoSeOfrece, Servicio } from '../../core/api/modelos';

const TEXTOS: Record<MotivoNoSeOfrece, string> = {
  INACTIVO: 'No se ofrece al reservar: está inactivo.',
  SIN_BARBEROS: 'No se ofrece al reservar: ningún barbero activo lo realiza.',
  SIN_YAPE: 'No se ofrece al reservar: ninguno de sus barberos activos tiene Yape registrado.',
};

/** Aviso de por qué el servicio no se ofrece al reservar, o `null` si se ofrece. */
export function avisoNoSeOfrece({
  seOfrece,
  motivoNoSeOfrece,
}: Pick<Servicio, 'seOfrece' | 'motivoNoSeOfrece'>): string | null {
  if (seOfrece) {
    return null;
  }
  // Un motivo que esta versión no conoce también se avisa.
  return (motivoNoSeOfrece && TEXTOS[motivoNoSeOfrece]) ?? 'No se ofrece al reservar.';
}
