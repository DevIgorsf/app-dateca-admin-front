import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RascunhosProfessoresFachada } from '../../application/rascunhos-professores.fachada';
import { situacoes } from '../../domain/rascunhos-professores';

/** O que o professor encontra no endereço antigo da importação. */
@Component({
  selector: 'app-importacao-encerrada',
  imports: [DatePipe, RouterLink],
  providers: [RascunhosProfessoresFachada],
  template: `
    <div class="app-page">
      <h1 class="app-page__title">Importação de provas</h1>
      <p class="app-page__subtitle">A importação de arquivos agora é feita pela administração. Você continua montando provas com o banco oficial e com as suas questões.</p>
      <p>As provas que você já publicou continuam suas, com os relatórios e o histórico.</p>
      <p><a class="btn btn-primary" routerLink="/admin/montar-prova">Montar prova</a>
        <a class="btn btn-outline-primary ms-2" routerLink="/admin/questao/adicionar-questao">Nova questão</a></p>
      @if (rascunhos.ocupado()) { <p role="status">Carregando…</p> }
      @if (rascunhos.erro()) {
        <p role="alert">{{ rascunhos.erro() }} <button type="button" class="btn btn-link" (click)="rascunhos.carregarMeus()">Tentar novamente</button></p>
      }
      @if (rascunhos.meus().length) {
        <h2>Seus rascunhos</h2>
        @for (r of rascunhos.meus(); track r.id) {
          <article>
            <strong>{{ r.titulo }}</strong> · {{ situacoes[r.situacao].nome }}
            <small>{{ r.questoes }} {{ r.questoes === 1 ? 'questão' : 'questões' }} · {{ r.data | date: 'dd/MM/yyyy' }}</small>
            <small>{{ situacoes[r.situacao].explicacao }}</small>
            @if (r.observacao) { <small>Observação da administração: {{ r.observacao }}</small> }
          </article>
        }
      }
    </div>`,
  styles: `
    h2 { font-size:1.25rem; margin:1.5rem 0 .5rem }
    article { padding:.85rem 0; border-bottom:1px solid var(--app-border-strong); overflow-wrap:anywhere }
    small { display:block; margin-top:.25rem; color:var(--app-text-muted) }`,
})
export class ImportacaoEncerradaComponent {
  readonly rascunhos = inject(RascunhosProfessoresFachada);
  readonly situacoes = situacoes;

  constructor() {
    this.rascunhos.carregarMeus();
  }
}
