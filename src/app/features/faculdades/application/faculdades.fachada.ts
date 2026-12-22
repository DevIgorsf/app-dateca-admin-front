import type { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { DadosDaFaculdade, FaculdadeDoCatalogo, limparDados } from '../domain/faculdade';
import { FaculdadesCliente } from '../infrastructure/faculdades.cliente';

/** Catálogo de faculdades e a fila de sugestões dos alunos. Fornecida pela tela. */
@Injectable()
export class FaculdadesFachada {
  private readonly cliente = inject(FaculdadesCliente);
  readonly lista = signal<FaculdadeDoCatalogo[]>([]);
  readonly sugeridas = computed(() => this.lista().filter(f => f.situacao === 'SUGERIDA'));
  readonly ativas = computed(() => this.lista().filter(f => f.situacao === 'ATIVA'));
  readonly carregou = signal(false);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');

  carregar() {
    this.ocupado.set(true);
    this.cliente.listar().subscribe({
      next: lista => {
        this.lista.set(lista);
        this.carregou.set(true);
        this.ocupado.set(false);
      },
      error: e => this.falha(e, 'Não foi possível consultar as faculdades. Tente novamente.'),
    });
  }

  /** @return false se os dados não passam na validação, sem chamar a API */
  criar(dados: DadosDaFaculdade): boolean {
    const limpos = limparDados(dados);
    if (!limpos) return this.invalido();
    this.decidir(this.cliente.criar(limpos), `${limpos.nome} entrou no catálogo.`);
    return true;
  }

  editar(f: FaculdadeDoCatalogo, dados: DadosDaFaculdade): boolean {
    const limpos = limparDados(dados);
    if (!limpos) return this.invalido();
    this.decidir(this.cliente.editar(f.id, limpos), `${limpos.nome} foi atualizada.`);
    return true;
  }

  aprovar(f: FaculdadeDoCatalogo, dados: DadosDaFaculdade): boolean {
    const limpos = limparDados(dados);
    if (!limpos) return this.invalido();
    this.decidir(this.cliente.aprovar(f.id, limpos),
      `${limpos.nome} foi aprovada e entra no placar com ${f.alunos} ${f.alunos === 1 ? 'aluno' : 'alunos'}.`);
    return true;
  }

  juntar(origem: FaculdadeDoCatalogo, destino: FaculdadeDoCatalogo) {
    this.decidir(this.cliente.juntar(origem.id, destino.id),
      `${origem.nome} foi juntada a ${destino.nome}. ${origem.alunos === 1 ? 'O aluno passou' : 'Os alunos passaram'} para ela.`);
  }

  /** Recusa a sugestão ou apaga a faculdade sem alunos. */
  excluir(f: FaculdadeDoCatalogo) {
    this.decidir(this.cliente.excluir(f.id), f.situacao === 'SUGERIDA'
      ? `Sugestão ${f.nome} recusada. Quem sugeriu pode escolher outra faculdade no perfil.`
      : `${f.nome} saiu do catálogo.`);
  }

  private decidir(pedido: Observable<unknown>, aviso: string) {
    if (this.ocupado()) return;
    this.aviso.set('');
    this.erro.set('');
    this.ocupado.set(true);
    pedido.subscribe({
      next: () => {
        this.aviso.set(aviso);
        this.ocupado.set(false);
        this.carregar();
      },
      error: e => this.falha(e, 'Não foi possível salvar. Atualize a lista e tente de novo.'),
    });
  }

  private invalido(): false {
    this.aviso.set('');
    this.erro.set('Informe o nome da faculdade, com pelo menos 3 letras.');
    return false;
  }

  private falha(e: HttpErrorResponse, padrao: string) {
    this.ocupado.set(false);
    this.erro.set((e.status === 409 || e.status === 400) && e.error?.message ? e.error.message : padrao);
  }
}
