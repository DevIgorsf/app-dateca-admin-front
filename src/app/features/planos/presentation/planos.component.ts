import { DatePipe } from '@angular/common';
import { Component, effect, inject, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PlanosFachada } from '../application/planos.fachada';
import { descreverLimite, EdicaoPlano, edicaoDe, edicaoValida, LIMITE_MAXIMO, Modo, NOME_PUBLICO, PUBLICOS, renovacao } from '../domain/plano';

@Component({
  selector: 'app-planos',
  imports: [FormsModule, DatePipe],
  providers: [PlanosFachada],
  templateUrl: './planos.component.html',
  styleUrl: './planos.component.scss',
})
export class PlanosComponent {
  readonly planos = inject(PlanosFachada);
  readonly publicos = PUBLICOS;
  readonly nomePublico = NOME_PUBLICO;
  readonly edicaoValida = edicaoValida;
  readonly limite = descreverLimite;
  readonly renovacao = renovacao;
  readonly maximo = LIMITE_MAXIMO;
  readonly modos: { valor: Modo; nome: string }[] = [
    { valor: 'LIVRE', nome: 'Sem limite' }, { valor: 'LIMITADO', nome: 'Limitado' }, { valor: 'BLOQUEADO', nome: 'Bloqueado' },
  ];
  readonly acoes: Record<string, string> = { CRIAR: 'Criação', EDITAR: 'Edição', EXCLUIR: 'Exclusão' };
  edicao: EdicaoPlano | null = null;
  novoNome = '';
  novaDescricao = '';

  constructor() {
    effect(() => {
      const p = this.planos.selecionado();
      untracked(() => { this.edicao = p ? edicaoDe(p) : null; });
    });
    this.planos.carregar();
  }

  mudarModo(i: number, modo: Modo) {
    const b = this.edicao!.beneficios[i];
    b.modo = modo;
    if (modo === 'LIMITADO' && !b.limite) b.limite = 10;
  }

  alternarSegmento(id: number, incluir: boolean) {
    const e = this.edicao!;
    e.segmentos = incluir ? [...new Set([...e.segmentos, id])] : e.segmentos.filter(s => s !== id);
  }

  criar(modal: HTMLDialogElement) {
    this.planos.criar(this.novoNome, this.novaDescricao);
    this.novoNome = '';
    this.novaDescricao = '';
    modal.close();
  }

  excluir(modal: HTMLDialogElement) {
    modal.close();
    this.planos.excluir();
  }
}
