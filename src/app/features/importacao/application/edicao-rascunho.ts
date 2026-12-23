import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, OnDestroy, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { comparar } from '../domain/comparacao';
import { conferir, Conferencia, QuestaoRevisao, Rascunho } from '../domain/conferencia';
import { HistoricoDoRascunho } from '../domain/historico';
import { MedicaoDaEstacao, ResumoDeMedicao } from '../domain/medicao';
import type { ExamDraftReviewView, ResultadoPublicacao, ResumoRascunho } from '../domain/importacao';
import { BancoQuestoesCliente } from '../infrastructure/banco-questoes.cliente';
import { EdicaoProvaCliente } from '../infrastructure/edicao-prova.cliente';
import { ImportacaoCliente } from '../infrastructure/importacao.cliente';
import { destinos, Segmento } from '../../segmentos/domain/segmento';
import { SegmentosCliente } from '../../segmentos/infrastructure/segmentos.cliente';
import type { OrigemRascunho } from '../infrastructure/origem-rascunho';

const PAUSA_PARA_SALVAR_MS = 1000;
/** Digitação contínua vira um passo só do desfazer. */
const PAUSA_PARA_PASSO_MS = 500;

/**
 * Rascunho aberto na estação: carregamento, salvamento automático, figuras e publicação.
 * Fornecido pela tela, que edita `draft` diretamente e avisa cada mudança por `alterado`.
 */
@Injectable()
export class EdicaoRascunho implements OnDestroy {
  private readonly importacao = inject(ImportacaoCliente);
  private readonly provas = inject(EdicaoProvaCliente);
  private readonly banco = inject(BancoQuestoesCliente);
  private readonly cadastro = inject(SegmentosCliente);
  readonly segmentos = signal<Segmento[]>([]);
  readonly falhaSegmentos = signal(false);
  readonly lista = signal<ResumoRascunho[]>([]);
  readonly mensagem = signal('');
  readonly ocupado = signal(false);
  readonly situacao = signal('');
  /** Endereços locais das figuras já carregadas, por id. */
  readonly imagens = signal<Record<string, string>>({});
  draft?: Rascunho;
  pdf?: Blob;
  versao = 1;
  encerrada = false;
  private provaId: string | null = null;
  private origem?: OrigemRascunho;
  private publicada?: Rascunho;
  private diferencas?: ReturnType<typeof comparar>;
  private diagnostico?: Conferencia;
  private sujo = false;
  private espera?: ReturnType<typeof setTimeout>;
  private emCurso?: Promise<boolean>;
  private historico = new HistoricoDoRascunho();
  private esperaPasso?: ReturnType<typeof setTimeout>;
  readonly podeDesfazer = signal(false);
  readonly podeRefazer = signal(false);
  /** Trabalho desta sessão. Só a importação é medida; a edição de prova publicada fica de fora. */
  readonly medicao = new MedicaoDaEstacao();
  private medindo = false;
  readonly resumoDaMedicao = signal<ResumoDeMedicao[] | null>(null);
  readonly falhaNaMedicao = signal(false);

  get comparacao() {
    if (!this.publicada || !this.draft) return undefined;
    return this.diferencas ??= comparar(this.publicada, this.draft);
  }
  get relatorio() {
    return this.diagnostico ??= conferir(this.draft!.questions);
  }
  /** Há edição que a API ainda não confirmou. */
  get pendente() {
    return this.sujo || !!this.emCurso;
  }

  async listar() {
    this.ocupado.set(true);
    try {
      this.lista.set(await firstValueFrom(this.importacao.listar()));
    } catch {
      this.mensagem.set('Não foi possível carregar seus rascunhos.');
    } finally {
      this.ocupado.set(false);
    }
  }

  criar(titulo: string, arquivo?: File) {
    return this.abrir(async () => {
      const draft = await firstValueFrom(this.importacao.criar(titulo.trim(), arquivo));
      this.origem = this.importacao.origem(draft.importJobId);
      this.pdf = arquivo;
      return draft;
    }, erro => erroAoAbrir(erro, false));
  }

  /** Sem `pdf`, o rascunho não está na lista de quem abre, e só a API sabe se há arquivo original. */
  retomar(item: { id: string; pdf?: boolean }) {
    return this.abrir(async () => {
      const draft = await firstValueFrom(this.importacao.getDraft(item.id));
      const origem = this.origem = this.importacao.origem(item.id);
      this.pdf = item.pdf === false ? undefined : await firstValueFrom(origem.original()).catch(erro => {
        if (item.pdf === undefined && erro instanceof HttpErrorResponse && erro.status === 404) return undefined;
        throw erro;
      });
      return draft;
    }, erro => erroAoAbrir(erro, true));
  }

  editarProva(provaId: string) {
    return this.abrir(async () => {
      const edicao = await firstValueFrom(this.provas.abrir(provaId));
      this.provaId = provaId;
      this.origem = this.provas.origem(provaId);
      this.versao = edicao.versao;
      this.publicada = edicao.publicada;
      this.pdf = edicao.pdf ? await firstValueFrom(this.origem.original()) : undefined;
      return edicao.draft;
    }, erro => mensagemDaApi(erro) || 'Não foi possível abrir a prova para edição.');
  }

  private async abrir(carregar: () => Promise<ExamDraftReviewView>, explicar: (erro: unknown) => string) {
    this.mensagem.set('');
    this.ocupado.set(true);
    try {
      this.draft = await carregar();
      this.medindo = !this.provaId;
      this.medicao.reiniciar();
      this.historico = new HistoricoDoRascunho();
      this.historico.iniciar(this.draft);
      this.atualizarHistorico();
      this.invalidar();
      this.sujo = false;
      this.situacao.set('Salvo');
      return true;
    } catch (erro) {
      this.mensagem.set(explicar(erro));
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }

  /** Só a administração consulta. Com um único destino possível, ele já vem escolhido. */
  async carregarSegmentos() {
    const draft = this.draft!;
    this.falhaSegmentos.set(false);
    try {
      const lista = destinos(await firstValueFrom(this.cadastro.listar()), draft.segmentoId);
      if (this.encerrada || this.draft !== draft) return;
      this.segmentos.set(lista);
      if (!draft.segmentoId && lista.length === 1) {
        draft.segmentoId = lista[0].id;
        this.alterado();
      }
    } catch {
      this.falhaSegmentos.set(true);
    }
  }

  /** Registra uma edição e agenda o salvamento. */
  alterado() {
    this.medicao.tocar();
    clearTimeout(this.esperaPasso);
    this.esperaPasso = setTimeout(() => this.registrarPasso(), PAUSA_PARA_PASSO_MS);
    this.podeDesfazer.set(true);
    this.agendarSalvamento();
  }

  private registrarPasso() {
    clearTimeout(this.esperaPasso);
    if (this.draft && this.historico.registrar(this.draft)) this.medicao.corrigiu();
    this.atualizarHistorico();
  }

  private atualizarHistorico() {
    this.podeDesfazer.set(this.historico.podeDesfazer);
    this.podeRefazer.set(this.historico.podeRefazer);
  }

  /** Volta o texto, o gabarito, a ordem e os dados ao passo anterior. As figuras não mudam. */
  desfazer(): boolean {
    return this.voltar(() => this.historico.desfazer(this.draft!));
  }

  refazer(): boolean {
    return this.voltar(() => this.historico.refazer(this.draft!));
  }

  private voltar(passo: () => boolean): boolean {
    clearTimeout(this.esperaPasso);
    if (!this.draft || !passo()) {
      this.atualizarHistorico();
      return false;
    }
    this.atualizarHistorico();
    this.medicao.tocar();
    this.medicao.corrigiu();
    this.agendarSalvamento();
    return true;
  }

  private agendarSalvamento() {
    this.invalidar();
    this.sujo = true;
    this.situacao.set('Alterações pendentes');
    clearTimeout(this.espera);
    this.espera = setTimeout(() => void this.salvar(), PAUSA_PARA_SALVAR_MS);
  }

  /** Um envio por vez. O que mudar durante o envio segue em outro pedido antes de concluir. */
  async salvar(): Promise<boolean> {
    clearTimeout(this.espera);
    if (this.emCurso) return this.emCurso;
    if (!this.sujo) return true;
    this.emCurso = this.enviar();
    try {
      return await this.emCurso;
    } finally {
      this.emCurso = undefined;
    }
  }

  private async enviar() {
    const draft = this.draft;
    if (!draft) return true;
    while (this.sujo) {
      if (!draft.title?.trim() || draft.questions.some(q => !Number.isInteger(q.number))) {
        this.situacao.set('Preencha o título e os números para salvar');
        return false;
      }
      this.sujo = false;
      this.situacao.set('Salvando…');
      const enviadas = [...draft.questions];
      try {
        const salvo = await firstValueFrom(this.origem!.salvar(comando(draft)));
        salvo.questions.forEach((q, i) => (enviadas[i].id = q.id));
      } catch (erro) {
        this.sujo = true;
        if (erro instanceof HttpErrorResponse && erro.status === 409) this.mensagem.set(erro.error.message);
        this.situacao.set('Falha ao salvar. Tente novamente.');
        return false;
      }
    }
    this.situacao.set('Salvo');
    return true;
  }

  /** Copia uma questão do banco para o rascunho e devolve a lista como ficou na API. */
  async copiarDoBanco(questao: string): Promise<QuestaoRevisao[]> {
    const copia = await firstValueFrom(this.banco.copiar(questao, this.draft!.importJobId, this.provaId));
    return copia.questions;
  }

  consultarBanco(busca: string) {
    return firstValueFrom(this.banco.buscar(busca.trim()));
  }

  compararComBanco(texto: string) {
    return firstValueFrom(this.banco.semelhantes(texto, this.provaId));
  }

  async anexar(q: QuestaoRevisao, png: Blob, letra?: string) {
    if (!q.id) throw new Error('Salve a questão antes de anexar.');
    const anteriores = new Set(q.images.map(img => img.id));
    const salvo = await firstValueFrom(this.origem!.anexar(q.id, png, letra));
    q.images.push(...salvo.questions.find(x => x.id === q.id)!.images.filter(img => !anteriores.has(img.id)));
    this.medicao.anexou();
    this.medicao.tocar();
    this.invalidar();
  }

  async carregarImagens(q: QuestaoRevisao) {
    const draft = this.draft;
    for (const imagem of q.images) {
      if (this.imagens()[imagem.id]) continue;
      try {
        const blob = await firstValueFrom(this.origem!.imagem(imagem.id));
        if (this.encerrada || this.draft !== draft) return;
        if (this.imagens()[imagem.id]) continue;
        this.imagens.update(atuais => ({ ...atuais, [imagem.id]: URL.createObjectURL(blob) }));
      } catch {
        this.mensagem.set('Falha ao carregar uma figura.');
      }
    }
  }

  /** Publica o rascunho salvo. Na edição de uma prova, cria a versão seguinte. */
  async publicar(paraAlunos: boolean): Promise<ResultadoPublicacao> {
    const resultado = await firstValueFrom(this.origem!.publicar(comando(this.draft!), paraAlunos));
    this.enviarMedicao(this.draft!.questions.filter(q => !q.annulled).length);
    return resultado;
  }

  /**
   * Envia o que a sessão mediu, sem esperar a resposta: a medição nunca atrasa nem impede o trabalho. Na publicação,
   * `aprovadas` leva as questões que seguiram para o banco.
   */
  enviarMedicao(aprovadas: number | null = null) {
    const draft = this.draft;
    if (!this.medindo || !draft || (!this.medicao.pendente && aprovadas === null)) return;
    const envio = this.medicao.retirar(draft.questions, !!this.pdf, aprovadas);
    this.importacao.medir(draft.importJobId, envio).subscribe({ error: () => this.medicao.devolver(envio) });
  }

  async carregarMedicao() {
    this.falhaNaMedicao.set(false);
    try {
      this.resumoDaMedicao.set(await firstValueFrom(this.importacao.resumoDaMedicao()));
    } catch {
      this.falhaNaMedicao.set(true);
    }
  }

  fechar() {
    this.enviarMedicao();
    this.liberar();
    this.draft = undefined;
    this.pdf = undefined;
  }

  ngOnDestroy() {
    this.encerrada = true;
    this.enviarMedicao();
    clearTimeout(this.espera);
    clearTimeout(this.esperaPasso);
    this.liberar();
  }

  private invalidar() {
    this.diagnostico = undefined;
    this.diferencas = undefined;
  }

  private liberar() {
    this.invalidar();
    Object.values(this.imagens()).forEach(url => URL.revokeObjectURL(url));
    this.imagens.set({});
  }
}

export function mensagemDaApi(erro: unknown): string | undefined {
  return erro instanceof HttpErrorResponse ? erro.error?.message : undefined;
}

function comando(draft: Rascunho) {
  const questions = draft.questions.map(({ images, ...q }) => ({
    ...q, imageIds: images.map(i => i.id),
    alternatives: q.alternatives.map(alt => ({
      ...alt, imageIds: images.filter(img => img.alternativeLabel === alt.label).map(img => img.id),
    })),
  }));
  return { ...draft, title: draft.title!.trim(), questions };
}

function erroAoAbrir(erro: unknown, existente: boolean): string {
  const padrao = existente ? 'Não foi possível abrir o rascunho.' : 'Não foi possível criar o rascunho.';
  if (!(erro instanceof HttpErrorResponse)) return padrao;
  switch (erro.status) {
    case 0:
      return 'Sem conexão com a API. Verifique se o serviço está disponível.';
    case 401:
    case 403:
      return 'Verifique sua sessão e a permissão de acesso à prova.';
    case 404:
    case 405:
      return existente
        ? 'O rascunho ou o PDF original não foi encontrado.'
        : 'A API não disponibiliza o cadastro de rascunhos. Verifique a versão do serviço.';
    case 413:
      return 'O arquivo ultrapassa o limite de envio de 20 MB.';
    default:
      return erro.status >= 500
        ? padrao + ' O servidor retornou um erro (' + erro.status + ').'
        : erro.error?.message || padrao;
  }
}
