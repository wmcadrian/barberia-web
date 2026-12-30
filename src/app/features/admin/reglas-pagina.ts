import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  max,
  min,
  required,
  SchemaPath,
  validate,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import {
  MatError,
  MatFormField,
  MatHint,
  MatLabel,
  MatPrefix,
  MatSuffix,
} from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSelect } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import {
  enfocarPrimerError,
  erroresDelServidor,
  MENSAJE_REVISA_CAMPOS,
} from '../../core/api/errores-formulario';
import { ReglasNegocio, ReglasNegocioPeticion } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { ConfiguracionApi } from './configuracion-api';
import { mensajeDelCampo } from './mensajes-campo';
import { ConCambiosSinGuardar } from './salir-sin-guardar';

/** Valores que acepta el backend para el intervalo entre inicios de cita (minutos). */
export const INTERVALOS_PERMITIDOS = [5, 10, 15, 20, 30, 60, 120] as const;

/**
 * Modelo del formulario: `null` mientras un campo numérico está vacío. El monto es texto
 * para mostrarlo siempre con 2 decimales ("10.00"); `''` si está vacío.
 */
type ModeloReglas = {
  [K in Exclude<keyof ReglasNegocioPeticion, 'adelantoMonto'>]: number | null;
} & { adelantoMonto: string };

const VACIO: ModeloReglas = {
  intervaloInicioMin: null,
  margenMin: null,
  anticipacionMin: null,
  diasMaxAdelante: null,
  adelantoMonto: '',
  minutosParaPagar: null,
  horasParaValidar: null,
  horasLimiteCancelar: null,
  toleranciaNoAsistioMin: null,
  maxCitasActivas: null,
};

function aModelo({ zonaHoraria: _zona, adelantoMonto, ...reglas }: ReglasNegocio): ModeloReglas {
  return { ...reglas, adelantoMonto: adelantoMonto.toFixed(2) };
}

const MENSAJE_MONTO = 'Debe estar entre S/ 0.00 y S/ 500.00';

/** Valida el monto escrito: número de 0 a 500 con como mucho 2 decimales. */
function errorDelMonto(texto: string) {
  if (!texto.trim()) {
    return undefined;
  }
  const monto = Number(texto);
  if (Number.isNaN(monto)) {
    return { kind: 'monto', message: 'Ingresa un monto válido' };
  }
  if (monto < 0 || monto > 500) {
    return { kind: 'monto', message: MENSAJE_MONTO };
  }
  return tieneHastaDosDecimales(monto)
    ? undefined
    : { kind: 'decimales', message: 'Usa como máximo 2 decimales' };
}

/** Obligatorio, entero y dentro de [minimo, maximo] (mismos límites que el backend). */
function enteroEntre(campo: SchemaPath<number | null>, minimo: number, maximo: number): void {
  const mensaje = `Debe estar entre ${minimo} y ${maximo}`;
  required(campo, { message: 'Ingresa un valor' });
  validate(campo, ({ value }) => {
    const valor = value();
    return valor !== null && !Number.isInteger(valor)
      ? { kind: 'entero', message: 'Debe ser un número entero' }
      : undefined;
  });
  min(campo, minimo, { message: mensaje });
  max(campo, maximo, { message: mensaje });
}

/** Como mucho 2 decimales (`@Digits(fraction = 2)`), tolerando el redondeo binario. */
export function tieneHastaDosDecimales(valor: number): boolean {
  const centimos = valor * 100;
  return Math.abs(centimos - Math.round(centimos)) < 1e-6;
}

/** F1-06: el admin cambia las reglas del negocio (todas juntas). */
@Component({
  selector: 'app-reglas-pagina',
  imports: [
    Boton,
    Campo,
    FormRoot,
    FormField,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatPrefix,
    MatSuffix,
    MatInput,
    MatSelect,
    MatOption,
    MatButton,
    MatProgressBar,
  ],
  templateUrl: './reglas-pagina.html',
  styleUrl: './admin-pagina.scss',
})
export class ReglasPagina implements ConCambiosSinGuardar {
  private readonly api = inject(ConfiguracionApi);
  private readonly avisos = inject(Avisos);
  private readonly injector = inject(Injector);
  private readonly mensajeError = viewChild<ElementRef<HTMLElement>>('mensajeError');

  protected readonly intervalos = INTERVALOS_PERMITIDOS;
  protected readonly mensajeDelCampo = mensajeDelCampo;
  protected readonly reglas = this.api.reglas();
  protected readonly errorServidor = signal<string | null>(null);

  /** Se reinicia con lo que devuelve el backend (al cargar y al guardar). */
  private readonly modelo = linkedSignal<ModeloReglas>(() =>
    this.reglas.hasValue() ? aModelo(this.reglas.value()) : VACIO,
  );

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.intervaloInicioMin, { message: 'Elige un intervalo' });
      validate(campo.intervaloInicioMin, ({ value }) => {
        const valor = value();
        return valor !== null && !INTERVALOS_PERMITIDOS.some((v) => v === valor)
          ? { kind: 'intervalo', message: 'Elige uno de los intervalos de la lista' }
          : undefined;
      });
      enteroEntre(campo.margenMin, 0, 60);
      enteroEntre(campo.anticipacionMin, 0, 1440);
      enteroEntre(campo.diasMaxAdelante, 1, 365);
      required(campo.adelantoMonto, { message: 'Ingresa un monto' });
      validate(campo.adelantoMonto, ({ value }) => errorDelMonto(value()));
      enteroEntre(campo.minutosParaPagar, 5, 120);
      enteroEntre(campo.horasParaValidar, 1, 48);
      enteroEntre(campo.horasLimiteCancelar, 0, 168);
      enteroEntre(campo.toleranciaNoAsistioMin, 0, 60);
      enteroEntre(campo.maxCitasActivas, 1, 10);
    },
    {
      submission: {
        action: async (formulario) => {
          this.errorServidor.set(null);
          try {
            const guardadas = await firstValueFrom(this.api.guardarReglas(this.peticion()));
            this.reglas.set(guardadas);
            // Lo guardado pasa a ser el punto de partida: sin cambios pendientes.
            this.formulario().reset();
            this.avisos.mostrar('Reglas guardadas.');
          } catch (error: unknown) {
            const deCampos = erroresDelServidor(error, formulario);
            this.errorServidor.set(deCampos.length ? MENSAJE_REVISA_CAMPOS : mensajeDeError(error));
            // Los errores del servidor se marcan al terminar la acción: enfocar tras pintarlos.
            afterNextRender(() => this.enfocarError(), { injector: this.injector });
            return deCampos;
          }
          return undefined;
        },
        onInvalid: () => this.enfocarError(),
      },
    },
  );

  tieneCambiosSinGuardar(): boolean {
    return this.formulario().dirty();
  }

  /** Foco al primer campo con error; si no hay ninguno, al mensaje de error general. */
  private enfocarError(): void {
    if (!enfocarPrimerError(this.formulario)) {
      this.mensajeError()?.nativeElement.focus();
    }
  }

  protected readonly mensajeCarga = computed(() => {
    const error = this.reglas.error();
    return error ? mensajeDeError(error) : null;
  });

  /** Vuelve a los valores guardados. */
  protected descartar(): void {
    this.errorServidor.set(null);
    this.modelo.set(this.reglas.hasValue() ? aModelo(this.reglas.value()) : VACIO);
    this.formulario().reset();
  }

  /** El formulario ya validó que no hay vacíos. El monto se redondea a céntimos. */
  private peticion(): ReglasNegocioPeticion {
    const m = this.modelo();
    return {
      intervaloInicioMin: m.intervaloInicioMin ?? 0,
      margenMin: m.margenMin ?? 0,
      anticipacionMin: m.anticipacionMin ?? 0,
      diasMaxAdelante: m.diasMaxAdelante ?? 0,
      adelantoMonto: Math.round(Number(m.adelantoMonto) * 100) / 100,
      minutosParaPagar: m.minutosParaPagar ?? 0,
      horasParaValidar: m.horasParaValidar ?? 0,
      horasLimiteCancelar: m.horasLimiteCancelar ?? 0,
      toleranciaNoAsistioMin: m.toleranciaNoAsistioMin ?? 0,
      maxCitasActivas: m.maxCitasActivas ?? 0,
    };
  }
}
