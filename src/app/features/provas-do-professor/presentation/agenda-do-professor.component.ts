import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProvasDoProfessorFachada } from '../application/provas-do-professor.fachada';
import { destino, vazia } from '../domain/provas';

/**
 * Abertura do painel do professor: o que está em curso, o que vem e o que pede revisão. Usa a fachada da tela que
 * a contém, para os números do painel e a agenda saírem da mesma consulta.
 */
@Component({
  selector: 'app-agenda-do-professor',
  imports: [DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="app-surface" aria-labelledby="titulo-agenda">
      <div class="cabecalho">
        <h2 id="titulo-agenda">Agenda</h2>
        <a routerLink="/admin/minhas-provas">Ver todas as provas</a>
      </div>
      @if (provas.ocupado()) { <p role="status">Carregando…</p> }
      @if (provas.erro()) {
        <p role="alert" class="erro">{{ provas.erro() }}
          <button type="button" class="btn btn-sm btn-outline-primary" (click)="provas.carregar()">Tentar de novo</button></p>
      }
      @if (provas.provas()) {
        @let a = provas.agenda();
        @if (vazia(a) && !provas.rascunhos().length) {
          <p class="vazio">Nada pendente. Monte uma prova para aplicá-la a uma turma.</p>
        } @else {
          @if (a.andamento.length) {
            <h3>Em andamento</h3>
            @for (p of a.andamento; track p.id) {
              <p><a routerLink="/admin/desempenho" [queryParams]="{ prova: p.id }">{{ p.titulo }}</a>
                <small>{{ destino(p) }} · {{ p.entregas }} {{ p.entregas === 1 ? 'entrega' : 'entregas' }} ·
                  {{ p.emAndamento }} respondendo agora ·
                  {{ p.encerramento ? 'encerra em ' + (p.encerramento | date:'dd/MM/yyyy') : 'sem encerramento' }}</small></p>
            }
          }
          @if (a.proximas.length) {
            <h3>Próximas aplicações</h3>
            @for (p of a.proximas; track p.id) {
              <p>{{ p.titulo }} <small>{{ destino(p) }} · abre em {{ p.abertura | date:'dd/MM/yyyy' }}</small></p>
            }
          }
          @if (a.revisar.length) {
            <h3>Encerradas com relatos pendentes</h3>
            @for (p of a.revisar; track p.id) {
              <p><a routerLink="/admin/desempenho" [queryParams]="{ prova: p.id }">{{ p.titulo }}</a>
                <small>{{ p.relatosAbertos }} {{ p.relatosAbertos === 1 ? 'relato de aluno aguarda' : 'relatos de alunos aguardam' }} parecer</small></p>
            }
          }
          @if (provas.rascunhos().length) {
            <h3>Montagens não publicadas</h3>
            @for (r of provas.rascunhos(); track r.id) {
              <p><a routerLink="/admin/montar-prova" [queryParams]="{ rascunho: r.id }">{{ r.titulo }}</a>
                <small>{{ r.questoes }} {{ r.questoes === 1 ? 'questão' : 'questões' }} · salvo em {{ r.atualizadoEm | date:'dd/MM/yyyy HH:mm' }}</small></p>
            }
          }
          @if (a.rascunhos.length) {
            <h3>Rascunhos</h3>
            @for (p of a.rascunhos; track p.id) {
              <p>{{ p.titulo }} <small>{{ p.questoes }} {{ p.questoes === 1 ? 'questão' : 'questões' }}, ainda não publicada</small></p>
            }
          }
        }
      }
    </section>`,
  styles: [`
    :host { display:block; margin-bottom:1.5rem }
    section { padding:1rem 1.25rem }
    .cabecalho { display:flex; justify-content:space-between; align-items:baseline; gap:.5rem; flex-wrap:wrap }
    h2 { font-size:1.1rem; font-weight:600; margin:0 }
    h3 { font-size:.95rem; font-weight:600; margin:1rem 0 .25rem }
    p { margin:.25rem 0 }
    small { display:block; opacity:.85 }
    .vazio { opacity:.85; margin-top:.5rem }
    .erro { color:var(--app-danger, #df515c); font-weight:600 }`],
})
export class AgendaDoProfessorComponent {
  readonly provas = inject(ProvasDoProfessorFachada);
  readonly destino = destino;
  readonly vazia = vazia;

  constructor() {
    this.provas.carregar();
    this.provas.carregarRascunhos();
  }
}
