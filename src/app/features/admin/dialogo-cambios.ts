import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose } from '@angular/material/dialog';
import { CampoAuditoria, RegistroAuditoria } from '../../core/api/modelos';
import { fechaHoraEn } from '../../core/fechas/fechas';
import { Boton } from '../../shared/boton/boton';
import { EtiquetaEstado } from '../../shared/etiqueta-estado/etiqueta-estado';
import { HojaModal } from '../../shared/hoja-modal/hoja-modal';
import { compararValores, etiquetasDe, LineaValor } from './cambios-auditoria';

/** Datos del diálogo: el registro y los campos de su entidad en el catálogo (`null` sin catálogo). */
export interface DatosDialogoCambios {
  registro: RegistroAuditoria;
  campos: CampoAuditoria[] | null;
}

/**
 * F1-07: detalle de un registro de auditoría. Muestra el valor anterior y el nuevo campo por
 * campo, de forma genérica (sirve para cualquier entidad del catálogo), con los nombres legibles
 * del catálogo (los técnicos si no cargó), y resalta lo que cambió.
 *
 * Uso: `dialog.open(DialogoCambios, { data: { registro, campos } })`.
 */
@Component({
  selector: 'app-dialogo-cambios',
  imports: [HojaModal, EtiquetaEstado, MatDialogClose, MatButton, Boton],
  templateUrl: './dialogo-cambios.html',
  styleUrl: './dialogo-cambios.scss',
})
export class DialogoCambios {
  private readonly datos = inject<DatosDialogoCambios>(MAT_DIALOG_DATA);
  protected readonly registro = this.datos.registro;
  protected readonly fecha = fechaHoraEn(this.registro.fecha, true);
  protected readonly campos = compararValores(
    this.registro.valorAnterior,
    this.registro.valorNuevo,
    etiquetasDe(this.datos.campos),
  );
  /** Sin literales de arreglo en la plantilla (evita sumar código al paquete inicial). */
  protected readonly sinLineas: LineaValor[] = [];
  protected readonly hayAnterior = this.campos.some((campo) => campo.anterior !== null);
  protected readonly hayNuevo = this.campos.some((campo) => campo.nuevo !== null);
  protected readonly cambiados = this.campos.filter((campo) => campo.cambio).length;
  /** "Cambió 1 de 10 campos" (solo si hay valor anterior y nuevo). */
  protected readonly resumen =
    this.hayAnterior && this.hayNuevo
      ? `${this.cambiados === 1 ? 'Cambió' : 'Cambiaron'} ${this.cambiados} de ${this.campos.length} ${this.campos.length === 1 ? 'campo' : 'campos'}.`
      : null;
}
