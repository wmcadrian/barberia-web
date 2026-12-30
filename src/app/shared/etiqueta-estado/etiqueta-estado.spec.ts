import { TestBed } from '@angular/core/testing';
import { EtiquetaEstado } from './etiqueta-estado';

describe('EtiquetaEstado', () => {
  it('muestra el texto con tono neutro por defecto y aplica el tono pedido', async () => {
    const fixture = TestBed.createComponent(EtiquetaEstado);
    fixture.componentRef.setInput('texto', 'Completada');
    await fixture.whenStable();
    const etiqueta: HTMLElement = fixture.nativeElement;
    expect(etiqueta.textContent).toBe('Completada');
    expect(etiqueta.dataset['tono']).toBe('neutro');

    fixture.componentRef.setInput('tono', 'exito');
    await fixture.whenStable();
    expect(etiqueta.dataset['tono']).toBe('exito');
  });
});
