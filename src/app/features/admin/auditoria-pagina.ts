import { BreakpointObserver } from '@angular/cdk/layout';
import { formatDate } from '@angular/common';
import { Component, computed, inject, LOCALE_ID, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, FormRoot, maxDate, minDate, validate } from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import {
  MatDatepicker,
  MatDatepickerInput,
  MatDatepickerToggle,
} from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption } from '@angular/material/core';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSelect } from '@angular/material/select';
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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import { FiltroAuditoria, Pagina, RegistroAuditoria } from '../../core/api/modelos';
import { provideAdaptadorFechas } from '../../core/fechas/adaptador-fechas';
import { aFechaIso, desdeFechaIso, fechaHoraEn, hoyEn, sumarMeses } from '../../core/fechas/fechas';
import { providePaginadorIntl } from '../../core/paginacion/paginador-intl';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { AuditoriaApi } from './auditoria-api';
import { DatosDialogoCambios, DialogoCambios } from './dialogo-cambios';
import {
  filtroDesdeUrl,
  MESES_MAXIMOS_URL,
  mismoFiltro,
  TAMANOS_PAGINA,
  urlDesdeFiltro,
} from './filtro-auditoria-url';
import { mensajeDelCampo } from './mensajes-campo';

/** Pantallas angostas (celular): la tabla pasa a una columna de resumen. */
export const CONSULTA_ESTRECHA = '(max-width: 599.98px)';

/** Registro con su fecha lista para mostrar (hora de Lima). */
export interface FilaAuditoria extends RegistroAuditoria {
  fechaTexto: string;
}

interface ModeloFiltros {
  entidad: string;
  accion: string;
  desde: Date | null;
  hasta: Date | null;
}

type FiltrosUrl = Pick<FiltroAuditoria, 'entidad' | 'accion' | 'desde' | 'hasta'>;

const modeloDesde = (filtro: FiltrosUrl): ModeloFiltros => ({
  entidad: filtro.entidad,
  accion: filtro.accion,
  desde: filtro.desde ? desdeFechaIso(filtro.desde) : null,
  hasta: filtro.hasta ? desdeFechaIso(filtro.hasta) : null,
});

/**
 * F1-07: consulta de la auditoría (solo ADMIN). Los filtros y la página viven en la URL; la
 * pantalla no conoce las entidades: las opciones salen del catálogo del backend.
 */
@Component({
  selector: 'app-auditoria-pagina',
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
    MatSelect,
    MatOption,
    MatDatepicker,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatButton,
    MatProgressBar,
    MatPaginator,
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
    RouterLink,
  ],
  providers: [provideAdaptadorFechas(), providePaginadorIntl()],
  templateUrl: './auditoria-pagina.html',
  styleUrl: './auditoria-pagina.scss',
})
export class AuditoriaPagina {
  private readonly api = inject(AuditoriaApi);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly dialogo = inject(MatDialog);
  private readonly locale = inject(LOCALE_ID);

  protected readonly mensajeDelCampo = mensajeDelCampo;
  protected readonly tamanosPagina = TAMANOS_PAGINA;

  protected readonly catalogo = this.api.catalogo();
  protected readonly retencionMeses = computed(() =>
    this.catalogo.hasValue() ? this.catalogo.value().retencionMeses : null,
  );

  /** Hoy en Lima. Se recalcula al usar los filtros (la página puede quedar abierta días). */
  private readonly hoy = signal(hoyEn());

  /** Filtro vigente: el de la URL, con las fechas acotadas a lo que la pantalla permite elegir. */
  private readonly parametros = toSignal(this.ruta.queryParamMap, { requireSync: true });
  private readonly limitesUrl = computed(() => ({
    minimo: sumarMeses(this.hoy(), -(this.retencionMeses() ?? MESES_MAXIMOS_URL)),
    maximo: this.hoy(),
  }));
  protected readonly filtro = computed(
    () => filtroDesdeUrl(this.parametros(), this.limitesUrl()),
    { equal: mismoFiltro },
  );
  protected readonly hayFiltros = computed(() => {
    const { entidad, accion, desde, hasta } = this.filtro();
    return !!(entidad || accion || desde || hasta);
  });

  protected readonly registros = this.api.registros(this.filtro);

  protected readonly entidades = computed(() =>
    this.catalogo.hasValue() ? this.catalogo.value().entidades : [],
  );
  protected readonly acciones = computed(() =>
    this.catalogo.hasValue() ? this.catalogo.value().acciones : [],
  );
  protected readonly errorCatalogo = computed(() => {
    const error = this.catalogo.error();
    return error ? mensajeDeError(error) : null;
  });
  protected readonly errorRegistros = computed(() => {
    const error = this.registros.error();
    return error ? mensajeDeError(error) : null;
  });

  /**
   * Página mostrada. Mientras se carga otra (al filtrar o paginar) se sigue viendo la anterior,
   * para que la tabla y el paginador no desaparezcan ni se pierda el foco.
   */
  protected readonly pagina = linkedSignal<
    { valor: Pagina<RegistroAuditoria> | undefined; cargando: boolean },
    Pagina<RegistroAuditoria> | null
  >({
    source: () => ({
      valor: this.registros.hasValue() ? this.registros.value() : undefined,
      cargando: this.registros.isLoading(),
    }),
    computation: ({ valor, cargando }, previo) =>
      valor ?? (cargando ? (previo?.value ?? null) : null),
  });
  protected readonly filas = computed<FilaAuditoria[]>(() =>
    (this.pagina()?.contenido ?? []).map((registro) => ({
      ...registro,
      fechaTexto: fechaHoraEn(registro.fecha),
    })),
  );
  protected readonly totalTexto = computed(() => {
    const total = this.pagina()?.totalElementos;
    if (total === undefined) {
      return '';
    }
    return total === 1 ? '1 registro' : `${total.toLocaleString(this.locale)} registros`;
  });

  private readonly estrecho = toSignal(
    inject(BreakpointObserver)
      .observe(CONSULTA_ESTRECHA)
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );
  protected readonly columnas = computed(() =>
    this.estrecho()
      ? ['resumen', 'detalle']
      : ['fecha', 'actor', 'entidad', 'accion', 'entidadId', 'detalle'],
  );

  protected readonly maximo = computed(() => desdeFechaIso(this.hoy()));
  /** Lo más antiguo que se conserva; sin catálogo no hay límite inferior. */
  protected readonly minimo = computed(() => {
    const meses = this.retencionMeses();
    return meses === null ? null : desdeFechaIso(sumarMeses(this.hoy(), -meses));
  });
  private readonly minimoTexto = computed(() => {
    const minimo = this.minimo();
    return minimo ? formatDate(minimo, 'longDate', this.locale) : '';
  });

  /** Solo los filtros de la URL (sin la página): cambiar de página no toca el formulario. */
  private readonly filtrosUrl = computed(
    () => {
      const { entidad, accion, desde, hasta } = this.filtro();
      return { entidad, accion, desde, hasta };
    },
    {
      equal: (a, b) =>
        a.entidad === b.entidad &&
        a.accion === b.accion &&
        a.desde === b.desde &&
        a.hasta === b.hasta,
    },
  );
  /** El formulario sigue a la URL (p. ej. al volver atrás en el navegador). */
  private readonly modelo = linkedSignal(() => modeloDesde(this.filtrosUrl()));

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      for (const fecha of [campo.desde, campo.hasta]) {
        minDate(fecha, () => this.minimo() ?? undefined, {
          message: () =>
            `Se conservan los últimos ${this.retencionMeses()} meses: elige desde el ${this.minimoTexto()}`,
        });
        maxDate(fecha, () => this.maximo(), { message: 'La fecha no puede ser posterior a hoy' });
      }
      validate(campo.hasta, ({ value, valueOf }) => {
        const desde = valueOf(campo.desde);
        const hasta = value();
        return desde && hasta && hasta < desde
          ? { kind: 'hastaAntesDeDesde', message: 'No puede ser anterior a la fecha desde' }
          : undefined;
      });
    },
    {
      submission: {
        action: async () => {
          const { entidad, accion, desde, hasta } = this.modelo();
          this.navegar({
            entidad,
            accion,
            desde: desde ? aFechaIso(desde) : '',
            hasta: hasta ? aFechaIso(hasta) : '',
            pagina: 0,
            tamano: this.filtro().tamano,
          });
          return undefined;
        },
      },
    },
  );

  /** Vuelve a calcular "hoy" (solo cambia algo si pasó la medianoche en Lima). */
  protected actualizarHoy(): void {
    this.hoy.set(hoyEn());
  }

  protected limpiarFiltros(): void {
    this.navegar({
      entidad: '',
      accion: '',
      desde: '',
      hasta: '',
      pagina: 0,
      tamano: this.filtro().tamano,
    });
    // Si la URL no cambia (ya estaba sin filtros), el formulario igual vuelve a vacío.
    this.modelo.set(modeloDesde({ entidad: '', accion: '', desde: '', hasta: '' }));
    this.formulario().reset();
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.navegar({ ...this.filtro(), pagina: evento.pageIndex, tamano: evento.pageSize });
  }

  protected irAPrimeraPagina(): void {
    this.navegar({ ...this.filtro(), pagina: 0 });
  }

  protected verCambios(registro: RegistroAuditoria): void {
    const entidad = this.entidades().find((opcion) => opcion.codigo === registro.entidad);
    const datos: DatosDialogoCambios = {
      registro,
      // Sin catálogo (o con una entidad que ya no está en él) se ven los nombres técnicos.
      campos: entidad?.campos ?? null,
    };
    this.dialogo.open(DialogoCambios, {
      data: datos,
      autoFocus: 'first-heading',
    });
  }

  /** Lleva el filtro a la URL; si es el mismo de ahora, vuelve a consultar (sirve para refrescar). */
  private navegar(filtro: FiltroAuditoria): void {
    if (mismoFiltro(filtro, this.filtro())) {
      this.registros.reload();
      return;
    }
    void this.router.navigate([], { relativeTo: this.ruta, queryParams: urlDesdeFiltro(filtro) });
  }
}
