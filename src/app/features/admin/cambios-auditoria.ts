import { CampoAuditoria } from '../../core/api/modelos';

/**
 * Comparación genérica de los valores de un registro de auditoría (F1-07). No conoce ninguna
 * entidad: recorre el JSON guardado (objetos, listas y valores simples) y marca qué cambió. Los
 * nombres legibles de los campos y de los valores enumerables salen del catálogo del backend
 * (`etiquetasDe`); sin catálogo se muestran los nombres técnicos del JSON.
 */

/** Texto de un valor ausente (`null`) dentro de un campo. */
export const TEXTO_SIN_VALOR = 'Sin valor';
/** Texto de una lista vacía. */
export const TEXTO_LISTA_VACIA = 'Ninguno';
/** Clave que se muestra cuando el valor guardado no es un objeto (p. ej. un número suelto). */
export const CLAVE_VALOR = 'valor';

/** Una línea de un valor; `cambio` marca las que no están en el otro lado. */
export interface LineaValor {
  texto: string;
  cambio: boolean;
}

/** Un campo (clave del JSON) con su valor antes y después. */
export interface CampoCambio {
  clave: string;
  /** Nombre legible del campo según el catálogo; la clave si no está en él. */
  etiqueta: string;
  /** `null` si el registro no tiene valor anterior (o nuevo), p. ej. al crear o al borrar. */
  anterior: LineaValor[] | null;
  nuevo: LineaValor[] | null;
  /** Solo cuando hay ambos valores y son distintos. */
  cambio: boolean;
}

/**
 * Cómo se nombran los campos y los valores. `legible` es `false` sin catálogo: entonces se usa el
 * formato técnico (`clave: valor, …`).
 */
export interface Etiquetas {
  legible: boolean;
  campo(clave: string): string;
  /** Etiqueta de un valor enumerable, o `null` si el campo no es enumerable o el valor no está. */
  valor(clave: string, valor: unknown): string | null;
  /** Posición del campo en el catálogo; los que no están van al final. */
  orden(clave: string): number;
}

/** Sin catálogo: nombres técnicos. */
export const ETIQUETAS_TECNICAS: Etiquetas = {
  legible: false,
  campo: (clave) => clave,
  valor: () => null,
  orden: () => 0,
};

/**
 * Etiquetas a partir de los campos de una entidad del catálogo. Las claves anidadas (p. ej. dentro
 * de `dias[]`) se buscan en la misma lista. Una clave o un valor que no esté se muestra tal cual.
 */
export function etiquetasDe(campos: readonly CampoAuditoria[] | null | undefined): Etiquetas {
  if (!campos) {
    return ETIQUETAS_TECNICAS;
  }
  const porClave = new Map(campos.map((campo) => [campo.clave, campo]));
  const orden = new Map(campos.map((campo, i) => [campo.clave, i]));
  return {
    legible: true,
    campo: (clave) => porClave.get(clave)?.etiqueta ?? clave,
    valor: (clave, valor) => {
      const valores = porClave.get(clave)?.valores;
      if (!valores || valor === null || typeof valor === 'object') {
        return null;
      }
      const texto = String(valor);
      return Object.hasOwn(valores, texto) ? valores[texto] : null;
    },
    orden: (clave) => orden.get(clave) ?? campos.length,
  };
}

type Objeto = Record<string, unknown>;

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Igualdad profunda de valores JSON. */
export function iguales(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((elemento, i) => iguales(elemento, b[i]));
  }
  if (esObjeto(a) && esObjeto(b)) {
    const claves = Object.keys(a);
    return (
      claves.length === Object.keys(b).length &&
      claves.every((clave) => Object.hasOwn(b, clave) && iguales(a[clave], b[clave]))
    );
  }
  return false;
}

/** En el orden del catálogo: la base de datos (`jsonb`) no conserva el de las claves. */
function enOrden<T>(elementos: T[], clave: (elemento: T) => string, etiquetas: Etiquetas): T[] {
  return elementos.sort((a, b) => etiquetas.orden(clave(a)) - etiquetas.orden(clave(b)));
}

function simple(valor: unknown, etiquetas: Etiquetas, clave: string | null): string {
  const etiqueta = clave === null ? null : etiquetas.valor(clave, valor);
  if (etiqueta !== null) {
    return etiqueta;
  }
  if (valor === null || valor === undefined) {
    return TEXTO_SIN_VALOR;
  }
  if (typeof valor === 'boolean') {
    return valor ? 'Sí' : 'No';
  }
  if (typeof valor === 'string') {
    return valor === '' ? '""' : valor;
  }
  return String(valor);
}

/**
 * Un objeto en una línea. Con catálogo, el campo enumerable (p. ej. el día) va delante y los demás
 * separados por " · ": "Lunes: Abre 09:00 · Cierra 18:00". Sin catálogo: "diaSemana: 1, abre: 09:00".
 */
function objetoEnLinea(objeto: Objeto, etiquetas: Etiquetas): string {
  const entradas = enOrden(Object.entries(objeto), ([clave]) => clave, etiquetas);
  if (!etiquetas.legible) {
    return entradas
      .map(([clave, v]) => `${clave}: ${enLinea(v, etiquetas, true, clave)}`)
      .join(', ');
  }
  const indiceTitulo = entradas.findIndex(([clave, v]) => etiquetas.valor(clave, v) !== null);
  const titulo = indiceTitulo < 0 ? null : etiquetas.valor(...entradas[indiceTitulo]);
  const resto = entradas
    .filter((_, i) => i !== indiceTitulo)
    .map(([clave, v]) => `${etiquetas.campo(clave)} ${enLinea(v, etiquetas, true, clave)}`)
    .join(' · ');
  if (titulo === null) {
    return resto;
  }
  return resto ? `${titulo}: ${resto}` : titulo;
}

/**
 * Un valor en una sola línea: los objetos según `objetoEnLinea` y las listas como `a, b`.
 * `clave` es la del campo al que pertenece el valor (para traducir los enumerables).
 */
export function enLinea(
  valor: unknown,
  etiquetas: Etiquetas = ETIQUETAS_TECNICAS,
  anidado = false,
  clave: string | null = null,
): string {
  if (Array.isArray(valor)) {
    if (!valor.length) {
      return TEXTO_LISTA_VACIA;
    }
    const texto = valor.map((elemento) => enLinea(elemento, etiquetas, true, clave)).join(', ');
    return anidado ? `[${texto}]` : texto;
  }
  if (esObjeto(valor)) {
    const texto = objetoEnLinea(valor, etiquetas);
    return anidado ? `(${texto})` : texto;
  }
  return simple(valor, etiquetas, clave);
}

/** Líneas de un campo: una por elemento de una lista o por clave de un objeto. */
export function lineas(
  valor: unknown,
  etiquetas: Etiquetas = ETIQUETAS_TECNICAS,
  clave: string | null = null,
): string[] {
  if (Array.isArray(valor)) {
    return valor.length
      ? valor.map((elemento) => enLinea(elemento, etiquetas, false, clave))
      : [TEXTO_LISTA_VACIA];
  }
  if (esObjeto(valor)) {
    const entradas = enOrden(Object.entries(valor), ([k]) => k, etiquetas);
    return entradas.length
      ? entradas.map(([k, v]) => `${etiquetas.campo(k)}: ${enLinea(v, etiquetas, true, k)}`)
      : [TEXTO_SIN_VALOR];
  }
  return [simple(valor, etiquetas, clave)];
}

/**
 * Marca las líneas propias que no están en el otro lado, comparándolas como multiconjunto (por
 * conteo, sin importar el orden): cada línea del otro lado "cubre" a una sola línea igual de este
 * lado. Así, pasar de `[a, a]` a `[a]` marca un `a` en el anterior, y reordenar no marca nada
 * (el campo sí figura como cambiado, porque la comparación del campo es por posición).
 */
function marcar(propias: string[], otras: string[] | null, cambio: boolean): LineaValor[] {
  const disponibles = new Map<string, number>();
  for (const texto of otras ?? []) {
    disponibles.set(texto, (disponibles.get(texto) ?? 0) + 1);
  }
  return propias.map((texto) => {
    const quedan = disponibles.get(texto) ?? 0;
    if (quedan > 0) {
      disponibles.set(texto, quedan - 1);
    }
    return { texto, cambio: cambio && otras !== null && quedan === 0 };
  });
}

/**
 * Campos de un cambio, en el orden del catálogo. Sin él (o entre los que no están en él), en el del
 * valor nuevo y luego los que solo estaban antes.
 * Si el valor guardado no es un objeto, se muestra como un único campo `valor`.
 */
export function compararValores(
  anterior: unknown,
  nuevo: unknown,
  etiquetas: Etiquetas = ETIQUETAS_TECNICAS,
): CampoCambio[] {
  const hayAnterior = anterior !== null && anterior !== undefined;
  const hayNuevo = nuevo !== null && nuevo !== undefined;
  if (!hayAnterior && !hayNuevo) {
    return [];
  }
  const comoObjeto = (valor: unknown, hay: boolean): Objeto | null =>
    !hay ? null : esObjeto(valor) ? valor : { [CLAVE_VALOR]: valor };
  const antes = comoObjeto(anterior, hayAnterior);
  const despues = comoObjeto(nuevo, hayNuevo);
  const claves = enOrden(
    [...new Set([...Object.keys(despues ?? {}), ...Object.keys(antes ?? {})])],
    (clave) => clave,
    etiquetas,
  );

  return claves.map((clave) => {
    const lineasAntes = antes ? lineas(antes[clave], etiquetas, clave) : null;
    const lineasDespues = despues ? lineas(despues[clave], etiquetas, clave) : null;
    const cambio = antes !== null && despues !== null && !iguales(antes[clave], despues[clave]);
    return {
      clave,
      etiqueta: etiquetas.campo(clave),
      anterior: lineasAntes && marcar(lineasAntes, lineasDespues, cambio),
      nuevo: lineasDespues && marcar(lineasDespues, lineasAntes, cambio),
      cambio,
    };
  });
}
