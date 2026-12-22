import { DatePipe } from '@angular/common';
import { Component, inject, output } from '@angular/core';
import { ConvitesFachada } from '../application/convites.fachada';
import { PAPEIS, textoDoAcesso } from '../domain/pessoas';

/** Convites recebidos e a instituição atual da conta. Some quando não há nenhum dos dois. */
@Component({
  selector: 'app-convites-da-conta',
  imports: [DatePipe],
  providers: [ConvitesFachada],
  template: `
    @if (convites.minha(); as m) {
      @if (m.participacao || m.convites.length || convites.aviso()) {
        <section class="app-surface p-3" aria-labelledby="titulo-instituicao">
          <h2 id="titulo-instituicao">Instituição</h2>
          <p role="status">{{ convites.aviso() }}</p>
          @if (convites.erro()) { <p role="alert" class="alert alert-warning">{{ convites.erro() }}</p> }
          @if (m.participacao; as p) {
            <p>Você participa de <strong>{{ p.nome }}</strong> como {{ papeis[p.papel].toLowerCase() }} desde {{ p.desde | date:'dd/MM/yyyy' }}.</p>
            @if (acesso(p); as texto) { <p>{{ texto }}</p> }
            @if (!saindo) {
              <button type="button" class="btn btn-sm btn-outline-danger" [disabled]="convites.ocupado()" (click)="saindo = true">Sair da instituição</button>
            } @else {
              <p>Ao sair, você libera a vaga. Para voltar, precisa de um novo convite.</p>
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="saindo = false">Continuar participando</button>
              <button type="button" class="btn btn-sm btn-danger ms-2" [disabled]="convites.ocupado()" (click)="sair()">Sair</button>
            }
          }
          @for (c of m.convites; track c.id) {
            <article>
              <p><strong>{{ c.instituicao }}</strong> convidou você para participar como {{ papeis[c.papel].toLowerCase() }}.
                O convite vale até {{ c.expiraEm | date:'dd/MM/yyyy' }}.</p>
              <button type="button" class="btn btn-sm btn-primary" [disabled]="convites.ocupado() || !!m.participacao"
                (click)="aceitar(c.id, c.instituicao)">Aceitar</button>
              <button type="button" class="btn btn-sm btn-outline-secondary ms-2" [disabled]="convites.ocupado()" (click)="convites.recusar(c.id)">Recusar</button>
              @if (m.participacao) { <small class="d-block mt-1">Para aceitar, saia antes da instituição atual.</small> }
            </article>
          }
        </section>
      }
    }`,
  styles: [`h2 { font-size:1.1rem } article { margin-top:.75rem; padding-top:.75rem; border-top:1px solid #8999b522 } section { margin-top:1rem }`],
})
export class ConvitesDaContaComponent {
  readonly convites = inject(ConvitesFachada);
  readonly papeis = PAPEIS;
  readonly acesso = textoDoAcesso;
  /** Avisa a tela quando a participação muda. */
  readonly mudou = output<void>();
  saindo = false;

  constructor() {
    this.convites.carregar();
  }

  aceitar(id: number, instituicao: string) {
    this.convites.aceitar(id, instituicao, () => this.mudou.emit());
  }

  sair() {
    this.convites.sair(() => {
      this.saindo = false;
      this.mudou.emit();
    });
  }
}
