import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Aluno, AnaliseDaProva, Aplicacao, Detalhe, MetaDaTurma, Opcoes, TopicoDaProva, Turma, TurmasService } from './turmas.service';

@Component({
  selector: 'app-turmas',
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './turmas.component.html',
  styleUrl: './turmas.component.scss'
})
export class TurmasComponent {
  private service = inject(TurmasService);
  turmas = signal<Turma[]>([]);
  atual = signal<Detalhe | null>(null);
  /** Meta coletiva da turma aberta. Nula se não carregou: o resto da turma continua. */
  meta = signal<MetaDaTurma | null>(null);
  novaMeta: number | null = null;
  /** Tópicos de cada prova aplicada, carregados quando o professor pede. */
  analises = signal<Record<string, AnaliseDaProva>>({});
  enviada = signal('');
  ocupado = signal(false);
  aviso = signal('');
  copiado = signal(false);
  validade = '';
  opcoes = signal<Opcoes>({ instituicao: null });
  dados = { nome: '', periodo: '', disciplina: '', daInstituicao: false };
  situacoes: Record<string, string> = { CONVOCADO: 'Convocado', INICIADO: 'Iniciado', ENTREGUE: 'Entregue',
    AUTOMATICO: 'Enviado automaticamente', DISPENSADO: 'Dispensado', AUSENTE: 'Ausente' };
  confirmar?: () => void;
  pergunta = '';

  constructor() {
    this.carregar(inject(ActivatedRoute).snapshot.queryParamMap.get('turma'));
  }

  private async executar(acao: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.aviso.set('');
    this.enviada.set('');
    this.copiado.set(false);
    try { await acao(); }
    catch (e) {
      const erro = e as { error?: { message?: string; mensagem?: string } };
      this.aviso.set(erro.error?.message || erro.error?.mensagem || 'Não foi possível concluir. Atualize a turma e tente novamente.');
    } finally { this.ocupado.set(false); }
  }

  private async atualizar(id?: string | null) {
    const [turmas, opcoes] = await Promise.all([firstValueFrom(this.service.listar()), firstValueFrom(this.service.opcoes())]);
    this.opcoes.set(opcoes);
    this.turmas.set(turmas);
    const alvo = id && turmas.some(t => t.id === id) ? id : turmas[0]?.id;
    const [detalhe, meta] = alvo ? await Promise.all([
      firstValueFrom(this.service.detalhe(alvo)),
      firstValueFrom(this.service.meta(alvo)).catch(() => null),
    ]) : [null, null];
    if (detalhe?.turma.id !== this.atual()?.turma.id) this.analises.set({});
    this.atual.set(detalhe);
    this.meta.set(meta);
    this.novaMeta = meta?.questoes ?? null;
    this.validade = '';
  }

  carregar(id?: string | null) { return this.executar(() => this.atualizar(id)); }

  criar(modal: HTMLDialogElement) {
    return this.executar(async () => {
      const nova = await firstValueFrom(this.service.criar(this.dados));
      modal.close();
      this.dados = { nome: '', periodo: '', disciplina: '', daInstituicao: false };
      await this.atualizar(nova.id);
    });
  }

  async copiar(codigo: string, campo: HTMLInputElement) {
    try { await navigator.clipboard.writeText(codigo); this.copiado.set(true); }
    catch { campo.select(); this.aviso.set('Código selecionado. Use a opção de copiar do navegador.'); }
  }

  alterar(caminho: string, metodo: 'POST' | 'DELETE' | 'PUT', body?: object) {
    const id = this.atual()!.turma.id;
    return this.executar(async () => {
      await firstValueFrom(this.service.alterar(id, caminho, metodo, body));
      await this.atualizar(id);
    });
  }

  pedir(modal: HTMLDialogElement, pergunta: string, caminho: string, metodo: 'POST' | 'DELETE' | 'PUT', body?: object) {
    this.pergunta = pergunta;
    this.confirmar = () => { modal.close(); void this.alterar(caminho, metodo, body); };
    modal.showModal();
  }

  definirMeta() {
    const id = this.atual()!.turma.id;
    const questoes = this.novaMeta;
    if (!questoes || questoes < 1) return;
    return this.executar(async () => {
      const meta = await firstValueFrom(this.service.definirMeta(id, questoes));
      this.meta.set(meta);
      this.novaMeta = meta.questoes;
    });
  }

  verTopicos(prova: Aplicacao) {
    const id = this.atual()!.turma.id;
    return this.executar(async () => {
      const analise = await firstValueFrom(this.service.topicos(id, prova.id));
      this.analises.update(a => ({ ...a, [prova.id]: analise }));
    });
  }

  /** Manda questões do tópico para quem errou, depois de confirmar. */
  pedirRevisao(modal: HTMLDialogElement, prova: Aplicacao, topico: TopicoDaProva, questoes: 5 | 10) {
    const quantas = Math.min(questoes, topico.disponiveis);
    this.pergunta = `Mandar ${quantas} ${quantas === 1 ? 'questão' : 'questões'} de ${topico.topico} para `
      + `${topico.alunos} ${topico.alunos === 1 ? 'aluno que errou' : 'alunos que erraram'}? Eles recebem um aviso e têm 7 dias.`;
    this.confirmar = () => { modal.close(); void this.mandarRevisao(prova, topico, questoes); };
    modal.showModal();
  }

  podeRevisar(topico: TopicoDaProva) {
    return this.atual()!.turma.ativa && topico.alunos > 0 && topico.disponiveis > 0;
  }

  private mandarRevisao(prova: Aplicacao, topico: TopicoDaProva, questoes: 5 | 10) {
    const id = this.atual()!.turma.id;
    return this.executar(async () => {
      const revisao = await firstValueFrom(this.service.revisao(id, prova.id, topico.topico, questoes));
      await this.atualizar(id);
      this.enviada.set(`${revisao.titulo} enviada para ${revisao.alunos} ${revisao.alunos === 1 ? 'aluno' : 'alunos'}, com ${revisao.questoes} questões.`);
    });
  }

  percentualDaMeta(meta: MetaDaTurma) {
    return Math.min(100, Math.round((meta.feitas / meta.questoes) * 100));
  }

  /** Baixa o relatório da turma para abrir na planilha. */
  exportar() {
    const turma = this.atual()!.turma;
    return this.executar(async () => {
      const resposta = await firstValueFrom(this.service.planilha(turma.id));
      const nome = /filename="?([^";]+)"?/.exec(resposta.headers.get('Content-Disposition') ?? '')?.[1] ?? 'turma.csv';
      const endereco = URL.createObjectURL(resposta.body!);
      const link = document.createElement('a');
      link.href = endereco;
      link.download = nome;
      link.click();
      URL.revokeObjectURL(endereco);
    });
  }

  /** A aula ao vivo mostra o gabarito a cada questão: não serve para prova com cronômetro ou modo prova. */
  aoVivo(prova: Aplicacao, turma: Turma) {
    return turma.ativa && prova.status !== 'Encerrado' && !prova.minutos && !prova.gabaritoAoFinal;
  }

  novos(prova: Aplicacao, alunos: Aluno[]) {
    const ids = new Set(prova.participantes.map(a => a.id));
    return alunos.filter(a => !ids.has(a.id));
  }
}
