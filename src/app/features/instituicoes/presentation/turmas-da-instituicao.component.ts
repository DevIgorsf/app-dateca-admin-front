import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { TurmasDaInstituicaoFachada } from '../application/turmas-da-instituicao.fachada';
import { adesaoGeral, diaEMes, entregas, SITUACOES } from '../domain/turmas';

/** Relatório do gestor: turmas da instituição, alunos e entregas das provas aplicadas. Só leitura. */
@Component({
  selector: 'app-turmas-da-instituicao',
  imports: [DatePipe],
  providers: [TurmasDaInstituicaoFachada],
  template: `
    <div class="cabecalho">
      <h3>Turmas da instituição</h3>
      <button type="button" class="btn btn-sm btn-outline-primary" [disabled]="relatorio.ocupado()" (click)="relatorio.carregar()">Atualizar</button>
    </div>
    <p class="nota">Turmas que os professores criaram para a instituição. Elas aceitam só alunos com vaga aqui. As provas
      continuam dos professores; você acompanha as entregas, sem o estudo pessoal de cada aluno.</p>
    @if (relatorio.placar(); as placar) {
      <section class="placar" aria-labelledby="titulo-placar">
        <h4 id="titulo-placar">Placar da semana · {{ dia(placar.inicio) }} a {{ dia(placar.fim) }}</h4>
        <p class="nota">Pontos por aluno matriculado, com a fórmula do ranking do mês, para turmas de tamanhos diferentes
          disputarem igual. Só as turmas ativas. Toda segunda, o resultado da semana que terminou chega por e-mail.</p>
        @if (placar.turmas.length) {
          <table>
            <thead><tr><th>#</th><th>Turma</th><th>Pontos por aluno</th><th>Estudaram</th><th>Questões</th><th>Acerto</th><th>Meta da turma</th></tr></thead>
            <tbody>
              @for (l of placar.turmas; track l.turma) {
                <tr>
                  <td>{{ l.posicao }}º</td>
                  <td><strong>{{ l.nome }}</strong><small>{{ l.professor }}</small></td>
                  <td>{{ numero(l.pontosPorAluno) }}</td>
                  <td>{{ l.ativos }} de {{ l.alunos }}</td>
                  <td>{{ l.respondidas }}</td>
                  <td>{{ l.taxaAcerto === null ? '—' : numero(l.taxaAcerto) + '%' }}</td>
                  <td>{{ l.metaBatida ? 'Batida' : l.respondidas + ' de ' + l.meta }}</td>
                </tr>
              }
            </tbody>
          </table>
        } @else { <p>Nenhuma turma ativa na instituição.</p> }
      </section>
    }
    @if (relatorio.ocupado()) { <p role="status">Consultando…</p> }
    @if (relatorio.erro()) { <p role="alert" class="erro">{{ relatorio.erro() }}</p> }
    @if (relatorio.turmas(); as lista) {
      @for (t of lista; track t.turma.id) {
        <button type="button" class="turma" [class.atual]="t.turma.id === relatorio.detalhe()?.turma?.id"
          [disabled]="relatorio.ocupado()" (click)="relatorio.abrir(t.turma.id)">
          <strong>{{ t.turma.nome }}</strong>
          <small>{{ t.turma.disciplina }} · {{ t.turma.periodo }} · {{ t.professor }} · {{ t.alunos }} {{ t.alunos === 1 ? 'aluno' : 'alunos' }}{{ t.turma.ativa ? '' : ' · Arquivada' }}</small>
        </button>
      } @empty {
        <p>Nenhuma turma ainda. O professor com vaga escolhe, ao criar a turma, se ela é da instituição.</p>
      }
    }
    @if (relatorio.detalhe(); as d) {
      <section aria-labelledby="titulo-turma">
        <h4 id="titulo-turma">{{ d.turma.nome }}</h4>
        <p>{{ d.alunos.length }} {{ d.alunos.length === 1 ? 'aluno matriculado' : 'alunos matriculados' }} ·
          {{ d.aplicacoes.length }} {{ d.aplicacoes.length === 1 ? 'prova aplicada' : 'provas aplicadas' }}
          @if (geral(d) !== null) { · {{ geral(d) }}% das entregas esperadas }</p>
        @for (p of d.aplicacoes; track p.id) {
          <article>
            <span><strong>{{ p.titulo }}</strong> · {{ p.status }}</span>
            <small>{{ (p.abertura | date:'dd/MM/yyyy') || 'Abertura imediata' }} · {{ p.encerramento ? 'até ' + (p.encerramento | date:'dd/MM/yyyy') : 'sem encerramento' }}</small>
            <small>{{ entregas(p) }}</small>
            <details><summary>Situação de cada aluno</summary>
              @for (a of p.participantes; track a.id) { <p>{{ a.nome }} · {{ situacoes[a.situacao] || a.situacao }}</p> }
            </details>
          </article>
        } @empty { <p>Nenhuma prova aplicada nesta turma.</p> }
        <details><summary>Alunos e histórico de matrículas</summary>
          @for (a of d.alunos; track a.id) { <p>{{ a.nome }}</p> } @empty { <p>Nenhum aluno matriculado.</p> }
          @for (m of d.historico; track $index) {
            <small>{{ m.data | date:'dd/MM/yyyy HH:mm' }} · {{ m.nome }} · {{ m.entrada ? 'Entrada' : 'Saída' }}</small>
          }
        </details>
      </section>
    }`,
  styles: [`
    :host { display:block }
    .cabecalho { display:flex; align-items:baseline; flex-wrap:wrap; justify-content:space-between; gap:.5rem }
    h3 { font-size:1rem; font-weight:600; margin:0 }
    h4 { font-size:1rem; font-weight:600 }
    .nota { opacity:.85 }
    .turma { display:block; width:100%; text-align:left; margin:.4rem 0; padding:.75rem 1rem; border:1px solid #8999b544;
      border-radius:12px; background:transparent; color:inherit }
    .turma.atual { border-color:#368bfa; background:#368bfa15 }
    small { display:block; opacity:.85 }
    section { margin-top:1rem; padding-top:1rem; border-top:1px solid #8999b533 }
    article { padding:.7rem 0; border-bottom:1px solid #8999b533 }
    details { margin-top:.4rem }
    details p { margin:.2rem 0 }
    .erro { color:var(--app-danger, #df515c); font-weight:600 }
    .placar { margin:1rem 0; padding:0 0 1rem; border-top:0; border-bottom:1px solid #8999b533 }
    table { width:100%; border-collapse:collapse; font-size:.9rem }
    th, td { padding:.45rem .5rem; text-align:left; border-bottom:1px solid #8999b533; vertical-align:top }
    th { font-weight:600; opacity:.85 }`],
})
export class TurmasDaInstituicaoComponent {
  readonly relatorio = inject(TurmasDaInstituicaoFachada);
  readonly entregas = entregas;
  readonly geral = adesaoGeral;
  readonly situacoes = SITUACOES;
  readonly dia = diaEMes;

  numero(valor: number) {
    return valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  constructor() {
    this.relatorio.carregar();
  }
}
