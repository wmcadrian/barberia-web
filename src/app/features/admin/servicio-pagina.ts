import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import {
  disabled,
  form,
  FormField,
  FormRoot,
  maxLength,
  readonly,
  required,
  validate,
  ValidationError,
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
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, Observable, Subject, take } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import {
  enfocarPrimerError,
  erroresEnCampos,
  MENSAJE_REVISA_CAMPOS,
} from '../../core/api/errores-formulario';
import { Servicio, ServicioPeticion } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { avisoNoSeOfrece } from './aviso-servicio';
import { mensajeDelCampo } from './mensajes-campo';
import { aMontoValidado, errorDeMonto } from './montos';
import { ConCambiosSinGuardar } from './salir-sin-guardar';
import { ServiciosApi } from './servicios-api';

// Mismos límites que el backend.
export const MAX_NOMBRE = 80;
export const MAX_DESCRIPCION_SERVICIO = 250;
const PRECIO_MINIMO = { valor: 10, mensaje: 'No puede ser menor a S/ 10' };
const PRECIO_MAXIMO = { valor: 999_999.99, mensaje: 'No puede ser mayor a S/ 999,999.99' };

/** `duracionMin` es null si está vacía; el precio es texto para mostrarlo con 2 decimales. */
interface ModeloServicio {
  nombre: string;
  descripcion: string;
  duracionMin: number | null;
  precio: string;
  barberoIds: string[];
}

const VACIO: ModeloServicio = {
  nombre: '',
  descripcion: '',
  duracionMin: null,
  precio: '',
  barberoIds: [],
};

function aModelo(servicio: Servicio): ModeloServicio {
  return {
    nombre: servicio.nombre,
    descripcion: servicio.descripcion ?? '',
    duracionMin: servicio.duracionMin,
    precio: servicio.precio.toFixed(2),
    // También los inactivos ya asignados: hay que reenviarlos para que no se quiten.
    barberoIds: servicio.barberos.map((b) => b.id),
  };
}

/** F2-01: crear un servicio (sin `id`) o editar uno. El estado activo se cambia desde la lista. */
@Component({
  selector: 'app-servicio-pagina',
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
    RouterLink,
  ],
  templateUrl: './servicio-pagina.html',
  styleUrls: ['./admin-pagina.scss', './servicios-pagina.scss'],
})
export class ServicioPagina implements ConCambiosSinGuardar {
  private readonly api = inject(ServiciosApi);
  private readonly avisos = inject(Avisos);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly mensajeError = viewChild<ElementRef<HTMLElement>>('mensajeError');

  /** Parámetro de la ruta; sin él, el servicio es nuevo. */
  readonly id = input<string>();

  protected readonly mensajeDelCampo = mensajeDelCampo;
  protected readonly maxNombre = MAX_NOMBRE;
  protected readonly maxDescripcion = MAX_DESCRIPCION_SERVICIO;

  protected readonly guardando = signal(false);
  /** Cómo terminó cada envío: `true` si se guardó. */
  private readonly finDelEnvio = new Subject<boolean>();

  private readonly servicio = this.api.servicio(this.id);
  private readonly barberos = this.api.barberos();
  protected readonly cargando = computed(
    () => this.servicio.isLoading() || this.barberos.isLoading(),
  );
  protected readonly mensajeCarga = computed(() => {
    const error = this.servicio.error() ?? this.barberos.error();
    return error ? mensajeDeError(error) : null;
  });
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly aviso = computed(() =>
    this.servicio.hasValue() ? avisoNoSeOfrece(this.servicio.value()) : null,
  );

  private readonly asignados = computed(() =>
    this.servicio.hasValue() ? this.servicio.value().barberos : [],
  );
  /** Los activos y los inactivos que ya estaban asignados: uno inactivo no se puede asignar. */
  protected readonly opcionesBarberos = computed(() => {
    const ids = new Set(this.asignados().map((b) => b.id));
    return (this.barberos.hasValue() ? this.barberos.value() : []).filter(
      (b) => b.activo || ids.has(b.id),
    );
  });
  protected readonly inactivosAsignados = computed(() =>
    this.opcionesBarberos()
      .filter((b) => !b.activo)
      .map((b) => b.nombre)
      .join(', '),
  );

  private readonly modelo = linkedSignal<ModeloServicio>(() =>
    this.servicio.hasValue() ? aModelo(this.servicio.value()) : VACIO,
  );

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      // Mientras se guarda no se edita: se perdería. De solo lectura, un campo conserva el foco;
      // `mat-select` no lo admite y se deshabilita.
      readonly(campo, () => this.guardando());
      disabled(campo.barberoIds, () => this.guardando());
      required(campo.nombre, { message: 'Ingresa un nombre' });
      validate(campo.nombre, ({ value }) =>
        value() && !value().trim()
          ? { kind: 'soloEspacios', message: 'Ingresa un nombre' }
          : undefined,
      );
      maxLength(campo.nombre, MAX_NOMBRE, { message: `Máximo ${MAX_NOMBRE} caracteres` });
      maxLength(campo.descripcion, MAX_DESCRIPCION_SERVICIO, {
        message: `Máximo ${MAX_DESCRIPCION_SERVICIO} caracteres`,
      });
      required(campo.duracionMin, { message: 'Ingresa la duración' });
      validate(campo.duracionMin, ({ value }) => {
        const minutos = value();
        return minutos !== null && (minutos < 5 || minutos > 240 || minutos % 5 !== 0)
          ? { kind: 'duracion', message: 'Debe ser de 5 a 240 minutos, de 5 en 5' }
          : undefined;
      });
      required(campo.precio, { message: 'Ingresa el precio' });
      validate(campo.precio, ({ value }) => errorDeMonto(value(), PRECIO_MINIMO, PRECIO_MAXIMO));
    },
    {
      submission: {
        action: async () => {
          this.errorServidor.set(null);
          const id = this.id();
          this.guardando.set(true);
          try {
            const peticion = this.peticion();
            const guardado = await firstValueFrom(
              id ? this.api.cambiar(id, peticion) : this.api.crear(peticion),
            );
            this.avisos.mostrar(
              [id ? 'Servicio guardado.' : 'Servicio creado.', avisoNoSeOfrece(guardado)]
                .filter(Boolean)
                .join(' '),
            );
            this.guardando.set(false);
            this.formulario().reset();
            // Reemplaza a la navegación que estuviera esperando en `salirSinGuardarGuard`.
            void this.router.navigateByUrl('/admin/servicios');
            this.finDelEnvio.next(true);
          } catch (error: unknown) {
            this.guardando.set(false);
            const deCampos = this.erroresDeCampos(error);
            this.errorServidor.set(deCampos.length ? MENSAJE_REVISA_CAMPOS : mensajeDeError(error));
            // Los errores del servidor se marcan al terminar la acción: enfocar tras pintarlos.
            afterNextRender(() => this.enfocarError(), { injector: this.injector });
            this.finDelEnvio.next(false);
            return deCampos;
          }
          return undefined;
        },
        onInvalid: () => this.enfocarError(),
      },
    },
  );

  constructor() {
    afterNextRender(() => this.titulo().nativeElement.focus());
  }

  tieneCambiosSinGuardar(): boolean {
    return this.formulario().dirty();
  }

  envioEnCurso(): Observable<boolean> | null {
    return this.guardando() ? this.finDelEnvio.pipe(take(1)) : null;
  }

  protected reintentar(): void {
    for (const recurso of [this.servicio, this.barberos]) {
      if (recurso.error()) {
        recurso.reload();
      }
    }
  }

  private erroresDeCampos(error: unknown): ValidationError.WithOptionalFieldTree[] {
    // El único 409 es por nombre repetido y llega solo con el `detail`.
    if (error instanceof HttpErrorResponse && error.status === 409) {
      return [
        { kind: 'servidor', message: mensajeDeError(error), fieldTree: this.formulario.nombre },
      ];
    }
    const campos: Record<string, unknown> = {
      nombre: this.formulario.nombre,
      descripcion: this.formulario.descripcion,
      duracionMin: this.formulario.duracionMin,
      precio: this.formulario.precio,
      barberoIds: this.formulario.barberoIds,
    };
    // `barberoIds[2]` también se marca en la lista de barberos.
    return erroresEnCampos(error, (campo) => campos[campo.replace(/\[\d+\].*$/, '')]);
  }

  /** Foco al primer campo con error; si no hay ninguno, al mensaje de error general. */
  private enfocarError(): void {
    if (!enfocarPrimerError(this.formulario)) {
      this.mensajeError()?.nativeElement.focus();
    }
  }

  /** El formulario ya validó que no hay vacíos. */
  private peticion(): ServicioPeticion {
    const m = this.modelo();
    return {
      nombre: m.nombre.trim(),
      descripcion: m.descripcion.trim() || null,
      duracionMin: m.duracionMin ?? 0,
      precio: aMontoValidado(m.precio),
      barberoIds: m.barberoIds,
    };
  }
}
