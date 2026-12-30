import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import {
  DatosConfirmacion,
  DialogoConfirmacion,
} from '../dialogo-confirmacion/dialogo-confirmacion';
import { HojaModal } from './hoja-modal';

@Component({
  imports: [HojaModal, MatButton],
  template: `
    <app-hoja-modal titulo="Detalle" ancha>
      <p>Contenido</p>
      <button accion matButton type="button">Listo</button>
    </app-hoja-modal>
  `,
})
class HojaAncha {}

@Component({ template: '<button type="button" (click)="abrir()">Abrir</button>' })
class Anfitrion {
  private readonly dialogo = inject(MatDialog);
  resultado: boolean | undefined | null = null;

  abrir(): void {
    const data: DatosConfirmacion = {
      titulo: 'Borrar feriado',
      mensaje: '¿Seguro?',
      confirmar: 'Borrar',
    };
    this.dialogo
      .open<DialogoConfirmacion, DatosConfirmacion, boolean>(DialogoConfirmacion, { data })
      .afterClosed()
      .subscribe((resultado) => (this.resultado = resultado));
  }
}

const panel = () => document.querySelector('.cdk-overlay-pane')!;

describe('HojaModal y DialogoConfirmacion', () => {
  async function abrir() {
    const fixture = TestBed.createComponent(Anfitrion);
    document.body.appendChild(fixture.nativeElement);
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    boton.focus();
    boton.click();
    const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);
    return { fixture, boton, dialogo: await loader.getHarness(MatDialogHarness) };
  }

  const pulsar = (texto: string) =>
    [...panel().querySelectorAll('button')].find((b) => b.textContent?.trim() === texto)!.click();

  it('muestra título, mensaje y la acción antes que cancelar', async () => {
    const { dialogo } = await abrir();
    expect(await dialogo.getTitleText()).toBe('Borrar feriado');
    expect(await dialogo.getContentText()).toBe('¿Seguro?');
    expect([...panel().querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'Borrar',
      'Cancelar',
    ]);
    expect(panel().classList).toContain('app-hoja-modal');
    expect(panel().classList).not.toContain('app-hoja-modal-ancha');
  });

  it('se anuncia con su título', async () => {
    const { dialogo } = await abrir();
    const id = await dialogo.getAriaLabelledby();
    expect(document.getElementById(id!)?.textContent).toBe('Borrar feriado');
  });

  it('empieza en Cancelar y devuelve el foco al cerrar con Escape', async () => {
    // jsdom no calcula tamaños y el CDK solo enfoca elementos visibles.
    const ancho = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
    const { fixture, boton, dialogo } = await abrir();
    await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Cancelar'));
    await dialogo.close();
    await vi.waitFor(() => expect(document.activeElement).toBe(boton));
    expect(fixture.componentInstance.resultado).toBeUndefined();
    ancho.mockRestore();
  });

  it('confirma con true', async () => {
    const { fixture } = await abrir();
    pulsar('Borrar');
    await vi.waitFor(() => expect(fixture.componentInstance.resultado).toBe(true));
  });

  it('cancelar cierra sin confirmar', async () => {
    const { fixture } = await abrir();
    pulsar('Cancelar');
    // `mat-dialog-close` sin valor cierra con cadena vacía: no es una confirmación.
    await vi.waitFor(() => expect(fixture.componentInstance.resultado).not.toBeNull());
    expect(fixture.componentInstance.resultado).toBeFalsy();
  });

  it('la acción es primaria, o de peligro si se pide', async () => {
    const abrirCon = async (peligro?: boolean) => {
      const data: DatosConfirmacion = { titulo: 'T', mensaje: 'M', confirmar: 'Borrar', peligro };
      const ref = TestBed.inject(MatDialog).open(DialogoConfirmacion, { data });
      await vi.waitFor(() => expect(panel()?.querySelector('button')).toBeTruthy());
      ref.componentRef!.changeDetectorRef.detectChanges();
      const conPeligro = panel().querySelector('button')!.classList.contains('app-boton-peligro');
      ref.close();
      await vi.waitFor(() => expect(panel()).toBeNull());
      return conPeligro;
    };
    expect(await abrirCon()).toBe(false);
    expect(await abrirCon(true)).toBe(true);
  });

  it('puede ser ancha', async () => {
    TestBed.inject(MatDialog).open(HojaAncha);
    await vi.waitFor(() => expect(panel().classList).toContain('app-hoja-modal-ancha'));
  });
});
