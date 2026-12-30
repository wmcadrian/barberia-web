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
  applyEach,
  form,
  FormField,
  FormRoot,
  hidden,
  pattern,
  required,
  validate,
  ValidationError,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import {
  enfocarPrimerError,
  erroresEnCampos,
  erroresPorCampo,
  MENSAJE_REVISA_CAMPOS,
} from '../../core/api/errores-formulario';
import { DiaHorario, DiaSemana, HorarioSemanal } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { ConfiguracionApi } from './configuracion-api';
import { mensajeDelCampo } from './mensajes-campo';
import { ConCambiosSinGuardar } from './salir-sin-guardar';

/** Nombres de los días ISO (índice 0 = lunes). */
export const NOMBRES_DIA = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;

/** Hora `HH:mm` de 00:00 a 23:59 (misma regla que el backend). */
export const PATRON_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

interface FilaDia {
  diaSemana: DiaSemana;
  abierto: boolean;
  abre: string;
  cierra: string;
}

/** Las 7 filas de lunes a domingo; un día que no viene del backend está cerrado. */
function aFilas(horario: HorarioSemanal | null): { dias: FilaDia[] } {
  return {
    dias: NOMBRES_DIA.map((_, i) => {
      const diaSemana = (i + 1) as DiaSemana;
      const abierto = horario?.dias.find((d) => d.diaSemana === diaSemana);
      return abierto
        ? { diaSemana, abierto: true, abre: abierto.abre, cierra: abierto.cierra }
        : { diaSemana, abierto: false, abre: '', cierra: '' };
    }),
  };
}

/** Error del backend por un índice de la lista enviada: `dias[2].cierra`. */
const CAMPO_DIA = /^dias\[(\d+)\]\.(abre|cierra)$/;

/**
 * Errores sin campo en pantalla, con el inicio del mensaje general: `dias` (toda la semana),
 * `dias[2]` (un día) y `dias[2].diaSemana`.
 */
const ERRORES_GENERALES: readonly [RegExp, string][] = [
  [/^dias$/, 'El horario'],
  [/^dias\[\d+\]$/, 'Un día del horario'],
  [/^dias\[\d+\]\.diaSemana$/, 'El día de la semana'],
];

function mensajeSinCampo(campo: string | null, mensaje: string): string | undefined {
  const inicio = ERRORES_GENERALES.find(([patron]) => campo !== null && patron.test(campo));
  return inicio ? `${inicio[1]} ${mensaje}.` : undefined;
}

/** F1-06: horario semanal de atención, un solo tramo por día (o cerrado). */
@Component({
  selector: 'app-horario-pagina',
  imports: [
    Boton,
    Campo,
    FormRoot,
    FormField,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    MatSlideToggle,
    MatButton,
    MatProgressBar,
  ],
  templateUrl: './horario-pagina.html',
  styleUrls: ['./admin-pagina.scss', './horario-pagina.scss'],
})
export class HorarioPagina implements ConCambiosSinGuardar {
  private readonly api = inject(ConfiguracionApi);
  private readonly avisos = inject(Avisos);
  private readonly injector = inject(Injector);
  private readonly mensajeError = viewChild<ElementRef<HTMLElement>>('mensajeError');

  protected readonly nombres = NOMBRES_DIA;
  protected readonly mensajeDelCampo = mensajeDelCampo;
  protected readonly horario = this.api.horario();
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly mensajeCarga = computed(() => {
    const error = this.horario.error();
    return error ? mensajeDeError(error) : null;
  });

  private readonly modelo = linkedSignal(() =>
    aFilas(this.horario.hasValue() ? this.horario.value() : null),
  );

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      applyEach(campo.dias, (dia) => {
        // Un día cerrado no tiene horas: no se valida ni se envía.
        hidden(dia.abre, { when: ({ valueOf }) => !valueOf(dia.abierto) });
        hidden(dia.cierra, { when: ({ valueOf }) => !valueOf(dia.abierto) });
        required(dia.abre, { message: 'Ingresa la hora de apertura' });
        pattern(dia.abre, PATRON_HORA, { message: 'Usa el formato HH:mm (00:00 a 23:59)' });
        required(dia.cierra, { message: 'Ingresa la hora de cierre' });
        pattern(dia.cierra, PATRON_HORA, { message: 'Usa el formato HH:mm (00:00 a 23:59)' });
        validate(dia.cierra, ({ value, valueOf }) => {
          const abre = valueOf(dia.abre);
          // HH:mm con ceros a la izquierda: comparar como texto equivale a comparar horas.
          return PATRON_HORA.test(abre) && PATRON_HORA.test(value()) && value() <= abre
            ? { kind: 'cierraAntes', message: 'Debe ser posterior a la hora de apertura' }
            : undefined;
        });
      });
    },
    {
      submission: {
        action: async (formulario) => {
          this.errorServidor.set(null);
          const enviados = this.peticion();
          try {
            const guardado = await firstValueFrom(this.api.guardarHorario(enviados));
            this.horario.set(guardado);
            // Lo guardado pasa a ser el punto de partida: sin cambios pendientes.
            this.formulario().reset();
            this.avisos.mostrar('Horario guardado.');
          } catch (error: unknown) {
            const deCampos = erroresEnCampos(error, (campo) => {
              const coincidencia = CAMPO_DIA.exec(campo);
              const dia = coincidencia ? enviados.dias[Number(coincidencia[1])] : undefined;
              if (!coincidencia || !dia) {
                return undefined;
              }
              const fila = formulario.dias[dia.diaSemana - 1];
              return coincidencia[2] === 'abre' ? fila.abre : fila.cierra;
            });
            this.errorServidor.set(this.mensajeGeneral(error, deCampos));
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

  /** Vuelve al horario guardado. */
  protected descartar(): void {
    this.errorServidor.set(null);
    this.modelo.set(aFilas(this.horario.hasValue() ? this.horario.value() : null));
    this.formulario().reset();
  }

  /** Solo los días abiertos, en orden de lunes a domingo. */
  private peticion(): HorarioSemanal {
    const dias: DiaHorario[] = this.modelo()
      .dias.filter((fila) => fila.abierto)
      .map(({ diaSemana, abre, cierra }) => ({ diaSemana, abre, cierra }));
    return { dias };
  }

  /**
   * Errores sin campo en pantalla (`dias`, p. ej. un día repetido; `dias[i]`;
   * `dias[i].diaSemana`) se muestran arriba; si se marcaron filas, "Revisa los campos
   * marcados."; si no, el `detail`.
   */
  private mensajeGeneral(error: unknown, deCampos: ValidationError.WithOptionalFieldTree[]) {
    for (const { campo, mensaje } of erroresPorCampo(error)) {
      const general = mensajeSinCampo(campo, mensaje);
      if (general) {
        return general;
      }
    }
    return deCampos.length ? MENSAJE_REVISA_CAMPOS : mensajeDeError(error);
  }
}
