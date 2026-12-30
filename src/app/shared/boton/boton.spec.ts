import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButton } from '@angular/material/button';
import { MatButtonHarness } from '@angular/material/button/testing';
import { Boton, VarianteBoton } from './boton';

@Component({
  imports: [MatButton, Boton],
  template: `
    <button matButton appBoton>Reservar</button>
    <button matButton [appBoton]="variante()">Otro</button>
    <a matButton appBoton="secundario" href="#">Enlace</a>
  `,
})
class Anfitrion {
  readonly variante = signal<VarianteBoton>('peligro');
}

describe('Boton', () => {
  async function crear() {
    const fixture = TestBed.createComponent(Anfitrion);
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const boton = (text: string) => loader.getHarness(MatButtonHarness.with({ text }));
    await fixture.whenStable();
    return { fixture, boton };
  }

  it('sin valor es primario (con fondo)', async () => {
    const { boton } = await crear();
    expect(await (await boton('Reservar')).getAppearance()).toBe('filled');
  });

  it('también sirve en enlaces', async () => {
    const { boton } = await crear();
    expect(await (await boton('Enlace')).getAppearance()).toBe('outlined');
  });

  it('cambia de aspecto al cambiar la variante', async () => {
    const { fixture, boton } = await crear();
    const otro = await boton('Otro');
    const host = await otro.host();
    expect(await otro.getAppearance()).toBe('filled');
    expect(await host.hasClass('app-boton-peligro')).toBe(true);

    fixture.componentInstance.variante.set('neutro');
    expect(await otro.getAppearance()).toBe('outlined');
    expect(await host.hasClass('app-boton-peligro')).toBe(false);
    expect(await host.hasClass('app-boton-neutro')).toBe(true);
  });
});
