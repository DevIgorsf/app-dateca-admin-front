import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UserService } from 'src/app/service/auth/user.service';
import { PessoasFachada } from '../application/pessoas.fachada';
import { dia } from '../domain/instituicao';
import { emailValido, ESTADOS, impedimento, PapelNaInstituicao, PAPEIS, Pessoa, quantos, textoVagas } from '../domain/pessoas';

/** Vagas, participantes e convites. A fachada vem da tela, que escolhe a origem: administração ou gestão. */
@Component({
  selector: 'app-pessoas-instituicao',
  imports: [FormsModule, DatePipe],
  templateUrl: './pessoas-instituicao.component.html',
  styleUrl: './pessoas-instituicao.component.scss',
})
export class PessoasInstituicaoComponent {
  readonly fachada = inject(PessoasFachada);
  readonly papeis = PAPEIS;
  readonly estados = ESTADOS;
  readonly opcoes: PapelNaInstituicao[] = ['ALUNO', 'PROFESSOR', 'GESTOR'];
  readonly emailValido = emailValido;
  readonly impedimento = impedimento;
  readonly textoVagas = textoVagas;
  readonly quantos = quantos;
  readonly dia = dia;
  email = '';
  papel: PapelNaInstituicao = 'ALUNO';
  removendo: Pessoa | null = null;
  /** O gestor não remove a si mesmo: sai pela própria área. */
  private readonly sessao = inject(UserService);
  readonly eu = this.sessao.gestor ? this.sessao.login.toLowerCase() : '';

  convidar() {
    this.fachada.convidar(this.email, this.papel, () => { this.email = ''; });
  }

  confirmarRemocao(modal: HTMLDialogElement, pessoa: Pessoa) {
    this.removendo = pessoa;
    modal.showModal();
  }

  remover(modal: HTMLDialogElement) {
    if (this.removendo) this.fachada.remover(this.removendo.id, () => modal.close());
  }
}
