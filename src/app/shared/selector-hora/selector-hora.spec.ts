import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GrupoHoras, SelectorHora } from './selector-hora';

const GRUPOS: GrupoHoras[] = [
  {
    titulo: 'Mañana',
    horas: [
      { valor: '09:00', texto: '9:00', disponible: true },
      { valor: '09:30', texto: '9:30', disponible: false },
    ],
  },
  { titulo: 'Tarde', horas: [{ valor: '15:00', texto: '3:00', disponible: true }] },
];

describe('SelectorHora', () => {
  let fixture: ComponentFixture<SelectorHora>;
  let el: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(SelectorHora);
    fixture.componentRef.setInput('grupos', GRUPOS);
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  /** Opción cuyo nombre accesible (texto de su etiqueta) empieza con el texto dado. */
  const opcion = (texto: string) =>
    [...el.querySelectorAll('input')].find((i) =>
      i.labels![0].textContent!.trim().startsWith(texto),
    )!;

  it('muestra las horas en grupos con nombre', () => {
    expect(el.getAttribute('role')).toBe('radiogroup');
    expect(el.getAttribute('aria-label')).toBe('Hora');
    const nombres = [...el.querySelectorAll('[role="group"]')].map(
      (g) => document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent,
    );
    expect(nombres).toEqual(['Mañana', 'Tarde']);
  });

  it('emite el valor elegido y deja una sola hora marcada entre los grupos', async () => {
    const emitidas: (string | null)[] = [];
    fixture.componentInstance.elegida.subscribe((valor) => emitidas.push(valor));

    opcion('9:00').click();
    await fixture.whenStable();
    opcion('3:00').click();
    await fixture.whenStable();

    expect(emitidas).toEqual(['09:00', '15:00']);
    expect(opcion('9:00').checked).toBe(false);
    expect(opcion('3:00').checked).toBe(true);
  });

  it('una hora no disponible no se puede elegir y lo anuncia', () => {
    const noDisponible = opcion('9:30');
    noDisponible.click();
    expect(noDisponible.disabled).toBe(true);
    expect(noDisponible.labels![0].textContent).toContain('no disponible');
    expect(fixture.componentInstance.elegida()).toBeNull();
  });

  it('marca la hora recibida, salvo que ya no esté disponible', async () => {
    fixture.componentRef.setInput('elegida', '09:00');
    await fixture.whenStable();
    expect(opcion('9:00').checked).toBe(true);

    fixture.componentRef.setInput('elegida', '09:30');
    await fixture.whenStable();
    expect(el.querySelector('input:checked')).toBeNull();
  });
});
