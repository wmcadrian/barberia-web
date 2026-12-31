import { FieldTree } from '@angular/forms/signals';

/** Mensajes de errores que llegan sin texto (validadores propios de los controles). */
const MENSAJES_SIN_TEXTO: Record<string, string> = {
  matDatepickerParse: 'Escribe la fecha como día/mes/año',
};

/**
 * Mensaje de error de un campo: todos los del servidor (puede enviar varios) o, si no hay, el primero
 * del formulario. En estos se prefieren los errores con texto propio: algunos
 * controles (p. ej. el datepicker con `min`/`max`) agregan errores sin mensaje que repiten
 * una validación del formulario. Si ninguno trae texto, se usa uno genérico.
 */
export function mensajeDelCampo<T>(campo: FieldTree<T>): string | null {
  const errores = campo().errors();
  if (!errores.length) {
    return null;
  }
  const delServidor = errores.filter((e) => e.kind === 'servidor' && e.message);
  if (delServidor.length) {
    return [...new Set(delServidor.map((e) => e.message))].join('. ');
  }
  const conTexto = errores.find((error) => error.message);
  if (conTexto?.message) {
    return conTexto.message;
  }
  return MENSAJES_SIN_TEXTO[errores[0].kind] ?? 'Valor no válido';
}
