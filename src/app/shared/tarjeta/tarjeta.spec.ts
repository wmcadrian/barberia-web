import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatCard } from '@angular/material/card';
import { Tarjeta } from './tarjeta';

@Component({
  imports: [MatCard, Tarjeta],
  template: `
    <mat-card appTarjeta>Informativa</mat-card>
    <mat-card
      appTarjeta
      seleccionable
      [seleccionada]="elegida() === 'corte'"
      (elegida)="elegida.set('corte')"
    >
      Corte
    </mat-card>
  `,
})
class Anfitrion {
  readonly elegida = signal<string | null>(null);
}

describe('Tarjeta', () => {
  let fixture: ComponentFixture<Anfitrion>;
  let corte: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Anfitrion);
    await fixture.whenStable();
    corte = fixture.nativeElement.querySelector('[role="button"]');
  });

  const tecla = (key: string) => {
    const evento = new KeyboardEvent('keydown', { key, cancelable: true });
    corte.dispatchEvent(evento);
    return evento;
  };

  it('sin "seleccionable" es solo un contenedor', () => {
    const informativa: HTMLElement = fixture.nativeElement.querySelector('mat-card');
    expect(informativa.textContent).toContain('Informativa');
    expect(informativa.hasAttribute('role')).toBe(false);
    expect(informativa.hasAttribute('tabindex')).toBe(false);
    expect(informativa.hasAttribute('aria-pressed')).toBe(false);
  });

  it('se elige con clic y anuncia que está elegida', async () => {
    expect(corte.getAttribute('aria-pressed')).toBe('false');
    corte.click();
    await fixture.whenStable();
    expect(corte.getAttribute('aria-pressed')).toBe('true');
  });

  it('se elige con Enter', () => {
    expect(corte.tabIndex).toBe(0);
    tecla('Enter');
    expect(fixture.componentInstance.elegida()).toBe('corte');
  });

  it('se elige con Espacio sin desplazar la página', () => {
    expect(tecla(' ').defaultPrevented).toBe(true);
    expect(fixture.componentInstance.elegida()).toBe('corte');
  });
});
