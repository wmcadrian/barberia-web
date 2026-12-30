import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField, required } from '@angular/forms/signals';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInput } from '@angular/material/input';
import { MatInputHarness } from '@angular/material/input/testing';
import { Campo } from './campo';

@Component({
  imports: [Campo, FormField, MatError, MatFormField, MatInput, MatLabel],
  template: `
    <mat-form-field appCampo>
      <mat-label>Correo</mat-label>
      <input matInput [formField]="formulario.correo" />
      @if (formulario.correo().errors()[0]; as error) {
        <mat-error>{{ error.message }}</mat-error>
      }
    </mat-form-field>
  `,
})
class Anfitrion {
  readonly formulario = form(signal({ correo: '' }), (campo) => {
    required(campo.correo, { message: 'Ingresa tu correo' });
  });
}

describe('Campo', () => {
  async function crear() {
    const loader = TestbedHarnessEnvironment.loader(TestBed.createComponent(Anfitrion));
    return loader.getHarness(MatFormFieldHarness);
  }

  it('muestra la etiqueta encima aunque esté vacío y sin foco', async () => {
    const campo = await crear();
    expect(await campo.getLabel()).toContain('Correo');
    expect(await campo.isLabelFloating()).toBe(true);
  });

  it('muestra el error del formulario al salir del campo', async () => {
    const campo = await crear();
    expect(await campo.getTextErrors()).toEqual([]);

    const control = (await campo.getControl(MatInputHarness))!;
    await control.focus();
    await control.blur();
    expect(await campo.getTextErrors()).toEqual(['Ingresa tu correo']);
  });
});
