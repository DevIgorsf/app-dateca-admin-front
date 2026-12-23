import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import {
  descreverLinha, explicarFalta, Falta, LinhaDoModelo, linhaVazia, MAXIMO_LINHAS, ModeloDeProva, problemasDoModelo,
  QuestaoDoRascunho,
} from '../domain/montagem';
import { ModelosFachada } from '../application/modelos.fachada';

/** Questões sorteadas pelo modelo, na ordem das linhas, e as linhas que o banco não completou. */
export interface Sorteado {
  modelo: string;
  questoes: QuestaoDoRascunho[];
  faltas: Falta[];
}

const mensagem = (e: unknown, padrao: string) =>
  (e as { error?: { message?: string } })?.error?.message || padrao;

/** Modelos de prova do montador: distribuição por disciplina, assunto, dificuldade e quantidade. */
@Component({
  selector: 'app-modelos-de-prova',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ModelosFachada],
  template: `
    <details class="modelos" [open]="editando() !== null">
      <summary>Modelos de prova</summary>
      <p class="dica">Um modelo guarda quantas questões de cada disciplina, assunto e dificuldade a prova leva.
        O sorteio não repete questões nem enunciados iguais e substitui a seleção.</p>
      @if (erro()) { <p role="alert" class="erro">{{ erro() }}</p> }
      @if (editando() === null) {
        <div class="linha-acoes">
          <label>Modelo
            <select class="form-select" [value]="escolhido()" (change)="escolhido.set($any($event.target).value)" [disabled]="ocupado()">
              <option value="">{{ modelos().length ? 'Escolha um modelo' : 'Nenhum modelo salvo' }}</option>
              @for (m of modelos(); track m.id) { <option [value]="m.id">{{ m.nome }} · {{ m.total }} questões</option> }
            </select>
          </label>
          <button type="button" class="btn btn-outline-primary" [disabled]="!escolhido() || ocupado() || desabilitado()"
            (click)="sortear()">Sortear pelo modelo</button>
          <button type="button" class="btn btn-link" [disabled]="ocupado()" (click)="novo()">Novo modelo</button>
          @if (modeloEscolhido(); as m) {
            <button type="button" class="btn btn-link" [disabled]="ocupado()" (click)="editar(m)">Editar</button>
            <button type="button" class="btn btn-link text-danger" [disabled]="ocupado()" (click)="excluir(m)">Excluir</button>
          }
        </div>
        @if (modeloEscolhido(); as m) {
          <ul class="resumo">
            @for (l of m.linhas; track $index) { <li>{{ l.quantidade }} × {{ descrever(l) }}</li> }
          </ul>
        }
        @if (faltas().length) {
          <div class="faltas" role="status">
            <p><b>O banco não completou o modelo.</b> Confira antes de publicar:</p>
            <ul>@for (f of faltas(); track f.linha) { <li>{{ explicar(f) }}</li> }</ul>
          </div>
        }
      } @else {
        <form class="editor" (submit)="$event.preventDefault(); salvar()">
          <label>Nome do modelo
            <input class="form-control" name="nome" maxlength="120" required [value]="nome()" (input)="nome.set($any($event.target).value)">
          </label>
          <table>
            <thead><tr><th>Disciplina</th><th>Assunto</th><th>Dificuldade</th><th>Quantidade</th><th><span class="visually-hidden">Remover</span></th></tr></thead>
            <tbody>
              @for (l of linhas(); track $index; let i = $index) {
                <tr>
                  <td><select class="form-select" [attr.aria-label]="'Disciplina da linha ' + (i + 1)" [value]="l.materia"
                        (change)="alterar(i, { materia: $any($event.target).value })">
                    <option value="">Qualquer</option>
                    @for (m of materias(); track m) { <option [value]="m">{{ m }}</option> }
                  </select></td>
                  <td><input class="form-control" [attr.aria-label]="'Assunto da linha ' + (i + 1)" placeholder="Qualquer"
                        maxlength="255" [value]="l.assunto" [attr.list]="'assuntos-' + i" (focus)="carregarAssuntos(l.materia)"
                        (input)="alterar(i, { assunto: $any($event.target).value })">
                    <datalist [id]="'assuntos-' + i">@for (a of assuntos()[l.materia] ?? []; track a) { <option [value]="a"></option> }</datalist></td>
                  <td><select class="form-select" [attr.aria-label]="'Dificuldade da linha ' + (i + 1)" [value]="l.dificuldade"
                        (change)="alterar(i, { dificuldade: $any($event.target).value })">
                    <option value="">Qualquer</option><option>Fácil</option><option>Médio</option><option>Difícil</option>
                  </select></td>
                  <td><input class="form-control quantidade" type="number" min="1" max="100" [attr.aria-label]="'Quantidade da linha ' + (i + 1)"
                        [value]="l.quantidade" (input)="alterar(i, { quantidade: $any($event.target).valueAsNumber })"></td>
                  <td><button type="button" class="btn btn-sm btn-link" [attr.aria-label]="'Remover linha ' + (i + 1)"
                        [disabled]="linhas().length === 1" (click)="remover(i)">×</button></td>
                </tr>
              }
            </tbody>
          </table>
          <p>Total: {{ total() }} {{ total() === 1 ? 'questão' : 'questões' }}</p>
          @for (p of problemas(); track p) { <p class="erro" role="alert">{{ p }}</p> }
          <div class="linha-acoes">
            <button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="linhas().length >= maximoLinhas" (click)="adicionar()">Adicionar linha</button>
            <button type="submit" class="btn btn-sm btn-primary" [disabled]="ocupado() || problemas().length">Salvar modelo</button>
            <button type="button" class="btn btn-sm btn-link" (click)="editando.set(null)">Cancelar</button>
          </div>
        </form>
      }
    </details>`,
  styles: [`
    .modelos { margin: .75rem 0 }
    summary { font-weight: 600; cursor: pointer }
    .dica { font-size: .9rem; opacity: .85; margin: .5rem 0 }
    .linha-acoes { display: flex; flex-wrap: wrap; gap: .5rem; align-items: flex-end }
    .linha-acoes label { display: flex; flex-direction: column; gap: .25rem; min-width: 14rem }
    .resumo { margin: .5rem 0 0; font-size: .9rem }
    .faltas { margin-top: .5rem; padding: .5rem .75rem; border-left: 3px solid #e3a008 }
    table { width: 100%; margin: .5rem 0; border-collapse: separate; border-spacing: .25rem }
    th { font-size: .85rem; font-weight: 600 }
    .quantidade { max-width: 6rem }
    .erro { color: var(--app-danger, #df515c); font-weight: 600; margin: .25rem 0 }`],
})
export class ModelosDeProvaComponent {
  private readonly fachada = inject(ModelosFachada);
  readonly materias = input<string[]>([]);
  readonly desabilitado = input(false);
  readonly sorteado = output<Sorteado>();

  readonly modelos = signal<ModeloDeProva[]>([]);
  readonly escolhido = signal('');
  readonly modeloEscolhido = computed(() => this.modelos().find(m => m.id === this.escolhido()) ?? null);
  readonly faltas = signal<Falta[]>([]);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  /** Id do modelo em edição; vazio para um novo; nulo fora do editor. */
  readonly editando = signal<string | null>(null);
  readonly nome = signal('');
  readonly linhas = signal<LinhaDoModelo[]>([linhaVazia()]);
  readonly total = computed(() => this.linhas().reduce((soma, l) => soma + (l.quantidade || 0), 0));
  readonly problemas = computed(() => problemasDoModelo(this.nome(), this.linhas()));
  readonly assuntos = signal<Record<string, string[]>>({});
  readonly maximoLinhas = MAXIMO_LINHAS;
  readonly descrever = descreverLinha;
  readonly explicar = explicarFalta;

  constructor() {
    void this.carregar();
  }

  async carregar() {
    try {
      this.modelos.set(await this.fachada.listar());
    } catch {
      this.erro.set('Não foi possível carregar os modelos.');
    }
  }

  novo() {
    this.erro.set('');
    this.nome.set('');
    this.linhas.set([linhaVazia()]);
    this.editando.set('');
  }

  editar(m: ModeloDeProva) {
    this.erro.set('');
    this.nome.set(m.nome);
    this.linhas.set(m.linhas.map(l => ({ ...l })));
    this.editando.set(m.id);
  }

  alterar(i: number, parcial: Partial<LinhaDoModelo>) {
    this.linhas.update(lista => lista.map((l, j) => (j === i ? { ...l, ...parcial } : l)));
  }

  adicionar() {
    this.linhas.update(lista => [...lista, linhaVazia()]);
  }

  remover(i: number) {
    this.linhas.update(lista => lista.filter((_, j) => j !== i));
  }

  async carregarAssuntos(materia: string) {
    if (this.assuntos()[materia]) return;
    try {
      const lista = await this.fachada.assuntos(materia);
      this.assuntos.update(mapa => ({ ...mapa, [materia]: lista }));
    } catch { /* A lista de assuntos só sugere; o campo continua livre. */ }
  }

  async salvar() {
    if (this.ocupado() || this.problemas().length) return;
    this.ocupado.set(true);
    this.erro.set('');
    const id = this.editando();
    try {
      const salvo = await this.fachada.salvar(id ?? '', this.nome().trim(), this.linhas());
      this.modelos.update(lista => [...lista.filter(m => m.id !== salvo.id), salvo]
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
      this.escolhido.set(salvo.id);
      this.editando.set(null);
    } catch (e) {
      this.erro.set(mensagem(e, 'Não foi possível salvar o modelo.'));
    } finally {
      this.ocupado.set(false);
    }
  }

  async excluir(m: ModeloDeProva) {
    if (!confirm(`Excluir o modelo “${m.nome}”? As provas já publicadas não mudam.`)) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await this.fachada.excluir(m.id);
      this.modelos.update(lista => lista.filter(x => x.id !== m.id));
      this.escolhido.set('');
      this.faltas.set([]);
    } catch (e) {
      this.erro.set(mensagem(e, 'Não foi possível excluir o modelo.'));
    } finally {
      this.ocupado.set(false);
    }
  }

  async sortear() {
    const modelo = this.modeloEscolhido();
    if (!modelo || this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.faltas.set([]);
    try {
      const sorteio = await this.fachada.sortear(modelo.id);
      this.faltas.set(sorteio.faltas);
      this.sorteado.emit({ modelo: modelo.nome, questoes: sorteio.questoes, faltas: sorteio.faltas });
    } catch (e) {
      this.erro.set(mensagem(e, 'Não foi possível sortear. Sua seleção foi mantida.'));
    } finally {
      this.ocupado.set(false);
    }
  }
}
