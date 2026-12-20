import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Professor } from 'src/app/interfaces/professor';
import { ProfessorService } from 'src/app/service/professor/professor.service';

@Component({
    selector: 'app-create-professor',
    templateUrl: './create-professor.component.html',
    styleUrls: ['./create-professor.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class CreateProfessorComponent {
  registrationNumber: string = '';
  name: string = '';
  phone: string = '';
  email: string = '';
  validado: boolean = false;
  readonly enviando = signal(false);
  readonly erro = signal('');

  formulario: FormGroup = this.fomBuilder.group({
    registrationNumber: ['', Validators.required],
    name: ['', Validators.required],
    phone: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });

  constructor(
    private service: ProfessorService,
    private fomBuilder: FormBuilder,
    private router: Router
  ) { }


  async createProfessor() : Promise<void> {
    if (!this.formulario.valid || this.enviando()) return;
    this.enviando.set(true);
    this.erro.set('');
    try {
      const newProfessor: Professor = this.formulario.value;
      await this.service.create(newProfessor);
      await this.router.navigate(['/admin/professor']);
    } catch (erro) {
      this.erro.set(erro instanceof HttpErrorResponse && erro.status === 502
        ? 'O convite não foi enviado e a conta não foi criada. Verifique o serviço de e-mail.'
        : 'Não foi possível cadastrar. Confira a matrícula e o e-mail antes de tentar novamente.');
    } finally {
      this.enviando.set(false);
    }
  }

  cancelar() {
    this.router.navigate(['/admin/professor']);
  }

  habilitarBotao(): string {
    if (this.formulario.valid) {
      return 'botao-salvar';
    } else return 'botao-desabilitado';
  }

  campoValidado(campoAtual: string): string {
    if (
      this.formulario.get(campoAtual)?.errors &&
      this.formulario.get(campoAtual)?.touched
    ) {
      this.validado = false;
      return 'form-item input-invalido';
    } else {
      this.validado = true;
      return 'form-item';
    }
  }
}
