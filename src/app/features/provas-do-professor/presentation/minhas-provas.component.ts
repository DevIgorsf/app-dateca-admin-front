import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProvasDoProfessorFachada } from '../application/provas-do-professor.fachada';
import { destino, Filtro, podeDuplicar, podeEditar, SITUACOES, temRelatorio, TIPOS, versao } from '../domain/provas';

/** Lista própria do professor. A visão de todas as provas continua só da administração. */
@Component({
  selector: 'app-minhas-provas',
  imports: [DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProvasDoProfessorFachada],
  template: `
    <div class="app-page">
      <div class="app-page__toolbar">
        <div>
          <h1 class="app-page__title">Minhas provas</h1>
          <p class="app-page__subtitle">Provas que você montou ou importou, com turma, situação e versão.</p>
        </div>
        <a class="btn btn-primary" routerLink="/admin/montar-prova">Montar prova</a>
      </div>

      <form class="filtros app-surface" aria-label="Filtros" (submit)="$event.preventDefault()">
        <label>Busca
          <input class="form-control" type="search" name="busca" placeholder="Título ou turma"
            [value]="provas.filtro().busca" (input)="filtrar('busca', $event)">
        </label>
        <label>Origem
          <select class="form-select" name="tipo" [value]="provas.filtro().tipo" (change)="filtrar('tipo', $event)">
            <option value="">Todas</option>
            @for (t of tipos; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }
          </select>
        </label>
        <label>Turma
          <select class="form-select" name="turma" [value]="provas.filtro().turma" (change)="filtrar('turma', $event)">
            <option value="">Todas</option>
            <option value="sem">Fora de turma</option>
            @for (t of provas.turmas(); track t.id) { <option [value]="t.id">{{ t.nome }}</option> }
          </select>
        </label>
        <label>Situação
          <select class="form-select" name="situacao" [value]="provas.filtro().situacao" (change)="filtrar('situacao', $event)">
            <option value="">Todas</option>
            @for (s of situacoes; track s) { <option [value]="s">{{ s }}</option> }
          </select>
        </label>
        <label>Versão
          <select class="form-select" name="versoes" [value]="provas.filtro().versoes" (change)="filtrar('versoes', $event)">
            <option value="atuais">Atuais</option>
            <option value="anteriores">Substituídas</option>
            <option value="todas">Todas</option>
          </select>
        </label>
        <label>De
          <input class="form-control" type="date" name="de" [value]="provas.filtro().de" (change)="filtrar('de', $event)">
        </label>
        <label>Até
          <input class="form-control" type="date" name="ate" [value]="provas.filtro().ate" (change)="filtrar('ate', $event)">
        </label>
        <button type="button" class="btn btn-sm btn-outline-secondary" (click)="provas.limpar()">Limpar filtros</button>
      </form>

      @if (provas.ocupado()) { <p role="status">Carregando…</p> }
      @if (provas.erro()) {
        <p role="alert" class="erro">{{ provas.erro() }}
          <button type="button" class="btn btn-sm btn-outline-primary" (click)="provas.carregar()">Tentar de novo</button></p>
      }
      @if (provas.provas(); as todas) {
        <p class="total">{{ provas.filtradas().length }} de {{ todas.length }} {{ todas.length === 1 ? 'prova' : 'provas' }}</p>
        @for (p of provas.filtradas(); track p.id) {
          <article class="app-surface">
            <div class="linha">
              <strong>{{ p.titulo }}</strong>
              <span class="situacao" [attr.data-situacao]="p.situacao">{{ p.situacao }}</span>
            </div>
            <small>{{ rotulos[p.tipo] }} · {{ destino(p) }} · {{ versao(p) }}</small>
            <small>{{ p.abertura ? 'Abre em ' + (p.abertura | date:'dd/MM/yyyy') : 'Aberta desde a publicação' }} ·
              {{ p.encerramento ? 'encerra em ' + (p.encerramento | date:'dd/MM/yyyy') : 'sem encerramento' }} ·
              criada em {{ p.criadaEm | date:'dd/MM/yyyy' }}</small>
            <small>{{ p.questoes }} {{ p.questoes === 1 ? 'questão' : 'questões' }} · {{ p.entregas }}
              {{ p.entregas === 1 ? 'entrega' : 'entregas' }} · {{ p.emAndamento }} em andamento
              @if (p.relatosAbertos) { · <b>{{ p.relatosAbertos }} {{ p.relatosAbertos === 1 ? 'relato pendente' : 'relatos pendentes' }}</b> }</small>
            @if (temRelatorio(p) || podeEditar(p) || podeDuplicar(p)) {
              <div class="acoes">
                @if (temRelatorio(p)) {
                  <a class="btn btn-sm btn-outline-primary" routerLink="/admin/desempenho" [queryParams]="{ prova: p.id }">Relatório e impressão</a>
                }
                @if (podeEditar(p)) {
                  <a class="btn btn-sm btn-outline-primary" [routerLink]="['/admin/prova', p.id, 'editar']"
                    title="Publica uma nova versão; quem já respondeu mantém a correção da versão anterior">Editar nova versão</a>
                }
                @if (podeDuplicar(p)) {
                  <a class="btn btn-sm btn-outline-primary" routerLink="/admin/montar-prova" [queryParams]="{ duplicar: p.id }"
                    title="Abre a cópia no montador para revisar antes de publicar">Duplicar</a>
                }
              </div>
            }
          </article>
        } @empty {
          <p class="vazio">{{ todas.length ? 'Nenhuma prova com esses filtros.' : 'Você ainda não montou nenhuma prova.' }}</p>
        }
      }
    </div>`,
  styles: [`
    .filtros { display:flex; flex-wrap:wrap; align-items:flex-end; gap:.75rem; padding:1rem; margin-bottom:1rem }
    .filtros label { display:flex; flex-direction:column; gap:.25rem; font-size:.85rem; min-width:9rem }
    article { padding:.9rem 1rem; margin-bottom:.75rem }
    .linha { display:flex; justify-content:space-between; gap:.5rem; align-items:baseline }
    small { display:block; opacity:.85 }
    .situacao { font-size:.8rem; padding:.1rem .5rem; border-radius:999px; border:1px solid #8999b566 }
    .situacao[data-situacao="Ativo"] { border-color:#2e9e6b; color:#2e9e6b }
    .situacao[data-situacao="Agendado"] { border-color:#368bfa; color:#368bfa }
    .acoes { margin-top:.5rem; display:flex; gap:.5rem; flex-wrap:wrap }
    .total, .vazio { opacity:.85 }
    .erro { color:var(--app-danger, #df515c); font-weight:600 }`],
})
export class MinhasProvasComponent {
  readonly provas = inject(ProvasDoProfessorFachada);
  readonly rotulos = TIPOS;
  readonly tipos = Object.entries(TIPOS);
  readonly situacoes = SITUACOES;
  readonly destino = destino;
  readonly versao = versao;
  readonly temRelatorio = temRelatorio;
  readonly podeEditar = podeEditar;
  readonly podeDuplicar = podeDuplicar;

  constructor() {
    this.provas.carregar();
  }

  filtrar(campo: keyof Filtro, evento: Event) {
    this.provas.filtrar({ [campo]: (evento.target as HTMLInputElement).value });
  }
}
