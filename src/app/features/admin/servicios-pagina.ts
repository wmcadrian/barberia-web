import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCard } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { filter, finalize } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import { BarberoResumen, Servicio } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { Boton } from '../../shared/boton/boton';
import {
  DatosConfirmacion,
  DialogoConfirmacion,
} from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { EtiquetaEstado } from '../../shared/etiqueta-estado/etiqueta-estado';
import { Tarjeta } from '../../shared/tarjeta/tarjeta';
import { avisoNoSeOfrece } from './aviso-servicio';
import { ServiciosApi } from './servicios-api';

/** "Ana, Luis (inactivo)". */
function nombres(barberos: BarberoResumen[]): string {
  return barberos.map((b) => (b.activo ? b.nombre : `${b.nombre} (inactivo)`)).join(', ');
}

/**
 * F2-01: todos los servicios, también los inactivos, con su estado y el aviso si no se ofrecen al
 * reservar. Tarjetas y no tabla: la descripción, los barberos y el aviso no caben en columnas a 360px.
 */
@Component({
  selector: 'app-servicios-pagina',
  imports: [
    Boton,
    CurrencyPipe,
    EtiquetaEstado,
    MatButton,
    MatCard,
    MatProgressBar,
    RouterLink,
    Tarjeta,
  ],
  templateUrl: './servicios-pagina.html',
  styleUrls: ['./admin-pagina.scss', './servicios-pagina.scss'],
})
export class ServiciosPagina {
  private readonly api = inject(ServiciosApi);
  private readonly avisos = inject(Avisos);
  private readonly dialogo = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly mensajeLista = viewChild<ElementRef<HTMLElement>>('mensajeLista');
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');

  protected readonly servicios = this.api.servicios();
  protected readonly mensajeCarga = computed(() => {
    const error = this.servicios.error();
    return error ? mensajeDeError(error) : null;
  });
  protected readonly filas = computed(() =>
    this.servicios.hasValue()
      ? this.servicios.value().map((servicio) => ({
          ...servicio,
          barberosTexto: nombres(servicio.barberos) || 'ninguno',
          aviso: avisoNoSeOfrece(servicio),
        }))
      : [],
  );
  /** Id del servicio que se está activando o desactivando (uno a la vez). */
  protected readonly cambiando = signal<string | null>(null);
  /** Error al activar o desactivar; se muestra en la tarjeta de ese servicio. */
  protected readonly errorCambio = signal<{ id: string; mensaje: string } | null>(null);
  /** Error de un servicio que ya no está: se muestra sobre la lista, que se vuelve a cargar. */
  protected readonly errorLista = signal<string | null>(null);

  constructor() {
    // Al volver del formulario, el enlace que tenía el foco ya no existe.
    afterNextRender(() => this.titulo().nativeElement.focus());
  }

  protected confirmarDesactivar(servicio: Servicio): void {
    if (this.cambiando()) {
      return;
    }
    const data: DatosConfirmacion = {
      titulo: 'Desactivar servicio',
      mensaje: `¿Desactivar "${servicio.nombre}"? Dejará de ofrecerse al reservar. Las citas ya reservadas se mantienen y podrás reactivarlo cuando quieras.`,
      confirmar: 'Desactivar',
    };
    this.dialogo
      .open<DialogoConfirmacion, DatosConfirmacion, boolean>(DialogoConfirmacion, { data })
      .afterClosed()
      .pipe(filter((confirmado) => confirmado === true))
      .subscribe(() => this.cambiarEstado(servicio, false));
  }

  protected reactivar(servicio: Servicio): void {
    this.cambiarEstado(servicio, true);
  }

  private cambiarEstado({ id, nombre }: Servicio, activo: boolean): void {
    if (this.cambiando()) {
      return;
    }
    this.errorCambio.set(null);
    this.errorLista.set(null);
    this.cambiando.set(id);
    (activo ? this.api.activar(id) : this.api.desactivar(id))
      .pipe(finalize(() => this.cambiando.set(null)))
      .subscribe({
        next: (nuevo) => {
          this.servicios.update((lista) => lista?.map((s) => (s.id === id ? nuevo : s)));
          const aviso = activo ? avisoNoSeOfrece(nuevo) : null;
          this.avisos.mostrar(
            activo
              ? ['Servicio reactivado.', aviso].filter(Boolean).join(' ')
              : 'Servicio desactivado.',
          );
        },
        error: (error: unknown) => {
          const mensaje = mensajeDeError(error);
          if (!(error instanceof HttpErrorResponse && error.status === 404)) {
            this.errorCambio.set({ id, mensaje });
            return;
          }
          this.errorLista.set(`"${nombre}": ${mensaje}. Volvimos a cargar la lista.`);
          this.servicios.reload();
          // El botón que tenía el foco desaparece al recargar.
          afterNextRender(() => this.mensajeLista()?.nativeElement.focus(), {
            injector: this.injector,
          });
        },
      });
  }
}
