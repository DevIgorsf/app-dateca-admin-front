import { Component, inject } from '@angular/core';
import { ConvitesFachada } from '../application/convites.fachada';
import { PessoasFachada } from '../application/pessoas.fachada';
import { ORIGEM_GESTAO } from '../domain/pessoas';
import { ConvitesDaContaComponent } from './convites-da-conta.component';
import { PessoasInstituicaoComponent } from './pessoas-instituicao.component';
import { TurmasDaInstituicaoComponent } from './turmas-da-instituicao.component';

/** Área do gestor: as pessoas e as turmas da própria instituição. */
@Component({
  selector: 'app-minha-instituicao',
  imports: [PessoasInstituicaoComponent, ConvitesDaContaComponent, TurmasDaInstituicaoComponent],
  providers: [PessoasFachada, ConvitesFachada],
  template: `
    <div class="app-page">
      <div class="cabecalho">
        <div>
          <h1 class="app-page__title">{{ pessoas.pessoas()?.nome || 'Minha instituição' }}</h1>
          <p class="app-page__subtitle">Convide professores, alunos e outros gestores, acompanhe as vagas do contrato e as turmas.</p>
        </div>
        @if (pessoas.pessoas()) {
          <button type="button" class="btn btn-outline-danger" [disabled]="saida.ocupado()" (click)="confirmar.showModal()">Sair da gestão</button>
        }
      </div>
      @if (pessoas.semAcesso()) {
        <p role="alert" class="alert alert-info">{{ pessoas.semAcesso() }}</p>
        <app-convites-da-conta (mudou)="recarregar()" />
      } @else {
        <section><app-pessoas-instituicao /></section>
        @if (pessoas.pessoas()) { <section><app-turmas-da-instituicao /></section> }
      }
      <dialog #confirmar aria-labelledby="titulo-saida">
        <h2 id="titulo-saida">Sair da gestão?</h2>
        <p>Você deixa de ver e de gerenciar a instituição. Para voltar, outro gestor precisa convidar você de novo.
          Quem é o único gestor não pode sair.</p>
        @if (saida.erro()) { <p role="alert">{{ saida.erro() }}</p> }
        <div class="acoes">
          <button type="button" class="btn btn-outline-secondary" (click)="confirmar.close()">Cancelar</button>
          <button type="button" class="btn btn-danger" [disabled]="saida.ocupado()" (click)="sair(confirmar)">Sair</button>
        </div>
      </dialog>
    </div>`,
  styles: [`
    .cabecalho { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:1rem; margin-bottom:.75rem }
    section { padding:1.25rem; border:1px solid #8999b544; border-radius:14px; min-width:0; margin-bottom:1rem }
    dialog { width:min(30rem,95vw); padding:1.25rem; border:1px solid #8999b544; border-radius:14px; background:var(--app-surface); color:var(--app-text) }
    dialog::backdrop { background:#08172b99 }
    dialog h2 { font-size:1.15rem }
    .acoes { display:flex; flex-wrap:wrap; gap:.6rem; justify-content:flex-end }`],
})
export class MinhaInstituicaoComponent {
  readonly pessoas = inject(PessoasFachada);
  readonly saida = inject(ConvitesFachada);

  constructor() {
    this.recarregar();
  }

  recarregar() {
    this.pessoas.carregar(ORIGEM_GESTAO);
  }

  sair(modal: HTMLDialogElement) {
    this.saida.sair(() => {
      modal.close();
      this.recarregar();
    });
  }
}
