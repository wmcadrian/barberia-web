import { HttpErrorResponse } from '@angular/common/http';
import { formatDate } from '@angular/common';
import {
  Component,
  computed,
  ElementRef,
  inject,
  LOCALE_ID,
  signal,
  viewChild,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxDate,
  maxLength,
  minDate,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import {
  MatDatepicker,
  MatDatepickerInput,
  MatDatepickerToggle,
} from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatRow,
  MatRowDef,
  MatTable,
} from '@angular/material/table';
import { exhaustMap, filter, firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import { erroresDelServidor, MENSAJE_REVISA_CAMPOS } from '../../core/api/errores-formulario';
import { Feriado } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { provideAdaptadorFechas } from '../../core/fechas/adaptador-fechas';
import { aFechaIso, desdeFechaIso, hoyEn, sumarAnios } from '../../core/fechas/fechas';
import {
  DatosConfirmacion,
  DialogoConfirmacion,
} from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { ConfiguracionApi } from './configuracion-api';
import { mensajeDelCampo } from './mensajes-campo';

/** Un feriado se puede registrar hasta 2 años adelante (mismo límite que el backend). */
export const MAX_ANIOS_FERIADO = 2;
export const MAX_DESCRIPCION = 120;

const porFecha = (a: Feriado, b: Feriado) => a.fecha.localeCompare(b.fecha);

/** Feriado con su fecha lista para mostrar. */
export interface FilaFeriado extends Feriado {
  /** p. ej. "mar 29 dic 2026" (tabla). */
  fechaCorta: string;
  /** p. ej. "martes, 29 de diciembre de 2026" (lectores de pantalla y confirmación). */
  fechaLarga: string;
}

/** F1-06: feriados (días completos sin atención) desde hoy; agregar y borrar. */
@Component({
  selector: 'app-feriados-pagina',
  imports: [
    Boton,
    Campo,
    FormRoot,
    FormField,
    MatFormField,
    MatLabel,
    MatHint,
    MatError,
    MatSuffix,
    MatInput,
    MatDatepicker,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatButton,
    MatProgressBar,
    MatTable,
    MatColumnDef,
    MatHeaderCell,
    MatHeaderCellDef,
    MatCell,
    MatCellDef,
    MatHeaderRow,
    MatHeaderRowDef,
    MatRow,
    MatRowDef,
  ],
  providers: [provideAdaptadorFechas()],
  templateUrl: './feriados-pagina.html',
  styleUrls: ['./admin-pagina.scss', './feriados-pagina.scss'],
})
export class FeriadosPagina {
  private readonly api = inject(ConfiguracionApi);
  private readonly avisos = inject(Avisos);
  private readonly dialogo = inject(MatDialog);
  private readonly locale = inject(LOCALE_ID);
  private readonly tituloLista = viewChild.required<ElementRef<HTMLElement>>('tituloLista');

  protected readonly mensajeDelCampo = mensajeDelCampo;
  protected readonly columnas = ['fecha', 'descripcion', 'acciones'];
  protected readonly maxDescripcion = MAX_DESCRIPCION;
  /** Hoy en Lima. Se recalcula al usar el formulario (la página puede quedar abierta días). */
  private readonly hoy = signal(hoyEn());
  /** Límites del datepicker y de la validación: hoy hasta dentro de 2 años. */
  protected readonly minimo = computed(() => desdeFechaIso(this.hoy()));
  protected readonly maximo = computed(() =>
    desdeFechaIso(sumarAnios(this.hoy(), MAX_ANIOS_FERIADO)),
  );

  protected readonly feriados = this.api.feriados();
  protected readonly mensajeCarga = computed(() => {
    const error = this.feriados.error();
    return error ? mensajeDeError(error) : null;
  });
  /** `yyyy-MM-dd` se formatea como fecha local (sin desfase de zona horaria). */
  protected readonly filas = computed<FilaFeriado[]>(() =>
    this.feriados.hasValue()
      ? this.feriados.value().map((feriado) => ({
          ...feriado,
          fechaCorta: formatDate(feriado.fecha, 'EEE d MMM y', this.locale),
          fechaLarga: formatDate(feriado.fecha, 'fullDate', this.locale),
        }))
      : [],
  );
  protected readonly errorServidor = signal<string | null>(null);
  /** Error al borrar (se muestra sobre la lista). */
  protected readonly errorLista = signal<string | null>(null);
  /** Id del feriado que se está borrando. */
  protected readonly borrando = signal<string | null>(null);

  private readonly modelo = signal<{ fecha: Date | null; descripcion: string }>({
    fecha: null,
    descripcion: '',
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.fecha, { message: 'Elige una fecha válida (día/mes/año)' });
      minDate(campo.fecha, () => this.minimo(), {
        message: 'La fecha del feriado no puede estar en el pasado',
      });
      maxDate(campo.fecha, () => this.maximo(), {
        message: 'La fecha del feriado no puede ser de más de 2 años en el futuro',
      });
      required(campo.descripcion, { message: 'Ingresa una descripción' });
      validate(campo.descripcion, ({ value }) =>
        value() && !value().trim()
          ? { kind: 'soloEspacios', message: 'Ingresa una descripción' }
          : undefined,
      );
      maxLength(campo.descripcion, MAX_DESCRIPCION, {
        message: `Máximo ${MAX_DESCRIPCION} caracteres`,
      });
    },
    {
      submission: {
        action: async (formulario) => {
          this.errorServidor.set(null);
          const { fecha, descripcion } = this.modelo();
          try {
            const nuevo = await firstValueFrom(
              this.api.crearFeriado({
                fecha: aFechaIso(fecha as Date),
                descripcion: descripcion.trim(),
              }),
            );
            this.feriados.update((lista) => [...(lista ?? []), nuevo].sort(porFecha));
            this.modelo.set({ fecha: null, descripcion: '' });
            this.formulario().reset();
            this.avisos.mostrar('Feriado agregado.');
          } catch (error: unknown) {
            const deCampos = erroresDelServidor(error, formulario);
            // 400 sin errores[] (fecha pasada o muy lejana) y 409 (fecha repetida): el detail.
            this.errorServidor.set(deCampos.length ? MENSAJE_REVISA_CAMPOS : mensajeDeError(error));
            return deCampos;
          }
          return undefined;
        },
      },
    },
  );

  /** Vuelve a calcular "hoy" (solo cambia algo si pasó la medianoche en Lima). */
  protected actualizarHoy(): void {
    this.hoy.set(hoyEn());
  }

  protected confirmarBorrado(feriado: FilaFeriado): void {
    const datos: DatosConfirmacion = {
      titulo: 'Borrar feriado',
      mensaje: `¿Borrar el feriado del ${feriado.fechaLarga} (${feriado.descripcion})? Ese día volverá a seguir el horario semanal.`,
      confirmar: 'Borrar',
      peligro: true,
    };
    this.dialogo
      .open<DialogoConfirmacion, DatosConfirmacion, boolean>(DialogoConfirmacion, { data: datos })
      .afterClosed()
      .pipe(
        filter((confirmado) => confirmado === true),
        exhaustMap(() => {
          this.errorLista.set(null);
          this.borrando.set(feriado.id);
          return this.api.borrarFeriado(feriado.id);
        }),
      )
      .subscribe({
        next: () => {
          this.quitar(feriado.id);
          this.avisos.mostrar('Feriado borrado.');
        },
        error: (error: unknown) => {
          this.borrando.set(null);
          this.errorLista.set(mensajeDeError(error));
          // Si ya no existe (lo borró otra sesión), tampoco debe seguir en la lista.
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.quitar(feriado.id);
          }
        },
      });
  }

  /** Quita la fila y lleva el foco al título de la lista (el botón borrado ya no existe). */
  private quitar(id: string): void {
    this.borrando.set(null);
    this.feriados.update((lista) => (lista ?? []).filter((f) => f.id !== id));
    queueMicrotask(() => this.tituloLista().nativeElement.focus());
  }
}
