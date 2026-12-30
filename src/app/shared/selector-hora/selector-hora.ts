import { Component, input, model } from '@angular/core';

let siguienteId = 0;

/** Una hora de la grilla. */
export interface OpcionHora {
  /** Identifica la hora; es lo que emite `elegida`. */
  valor: string;
  /** Lo que se ve, ya formateado (p. ej. "9:30"). */
  texto: string;
  disponible: boolean;
}

/** Grupo de horas con su título (p. ej. "Mañana" y "Tarde"). */
export interface GrupoHoras {
  titulo: string;
  horas: OpcionHora[];
}

/**
 * Grilla de horarios para elegir una hora. Son botones de opción nativos: Tab entra y sale, las
 * flechas cambian de hora saltando las no disponibles, y el lector anuncia el estado de cada una.
 *
 * Uso: `<app-selector-hora [grupos]="grupos()" [(elegida)]="hora" />`.
 */
@Component({
  selector: 'app-selector-hora',
  template: `
    @for (grupo of grupos(); track grupo.titulo) {
      <div role="group" [attr.aria-labelledby]="id + '-' + $index">
        <p class="titulo" [id]="id + '-' + $index">{{ grupo.titulo }}</p>
        <div class="grilla">
          @for (hora of grupo.horas; track hora.valor) {
            <label class="hora">
              <input
                type="radio"
                [name]="id"
                [value]="hora.valor"
                [disabled]="!hora.disponible"
                [checked]="hora.disponible && hora.valor === elegida()"
                (change)="elegida.set(hora.valor)"
              />
              <span class="texto">{{ hora.texto }}</span>
              @if (!hora.disponible) {
                <span class="cdk-visually-hidden">(no disponible)</span>
              }
            </label>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './selector-hora.scss',
  host: { role: 'radiogroup', '[attr.aria-label]': 'etiqueta()' },
})
export class SelectorHora {
  readonly grupos = input.required<GrupoHoras[]>();
  /** `valor` de la hora elegida, o `null`. */
  readonly elegida = model<string | null>(null);
  /** Nombre accesible de toda la grilla. */
  readonly etiqueta = input('Hora');

  protected readonly id = `selector-hora-${siguienteId++}`;
}
