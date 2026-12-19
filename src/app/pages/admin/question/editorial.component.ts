import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { QuestaoBanco } from 'src/app/interfaces/banco-questoes';

export const editorialUrl = environment.ApiUrl + '/questao/editorial';
export interface Candidato {
  id: string; titulo: string | null; provaId: string | null; numero: number; enunciado: string; percentual?: number;
}
interface Historico {
  id: number; relato: number; titulo: string; versao: number; numero: number; turma: string | null;
  tipo: string; parecer: string; comunicado: string; entregas: number; aumentos: number; reducoes: number;
  aprovador: number; data: string;
}
interface Proposta {
  tipo: string; parecer: string; comunicado: string; alternativa: string | null; enunciado: string | null;
}
interface Previa {
  proposta: Proposta; entregas: number; aumentos: number; reducoes: number; pontosPorQuestao: number;
}
interface Registro {
  versao: number; turma: string | null; alternativa: string | null; opcoes: string[];
  comunicado: string; tipo: string; entregas: number; aumentos: number; reducoes: number;
  publicadaEm: string; aprovador: number;
  id: number; questao: string; titulo: string; provaId: string | null; enunciado: string;
  motivo: string; descricao: string; parecer: string | null;
}
const vazia = () => ({ disciplina: '', especialidade: '', assunto: '', resolucao: '', referencia: '' });

@Component({
  selector: 'app-editorial',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './editorial.component.html',
  styleUrl: './editorial.component.scss'
})
export class EditorialComponent {
  private http = inject(HttpClient);
  private modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  admin = input(false);
  disciplinas = input<string[]>([]);
  salvo = output<void>();
  ocupada = signal(false);
  aviso = signal('');
  similares = signal<Candidato[]>([]);
  relatos = signal<Registro[]>([]);
  historico = signal<Historico[]>([]);
  historicoAberto = signal(false);

  consultarHistorico() {
    this.historicoAberto.set(true);
    this.historico.set([]);
    return this.executar(async () => {
      this.historico.set(await firstValueFrom(this.http.get<Historico[]>(editorialUrl + '/historico')));
    });
  }
  selecionado = signal<number | null>(null);
  previa = signal<Previa | null>(null);
  letras = 'ABCDE';
  tipos: Record<string,string> = {
    TEXTO: 'Corrigir o enunciado em novas cópias', FUTURA: 'Alterar o gabarito em novas cópias',
    GABARITO: 'Alterar o gabarito e recalcular', ANULAR: 'Anular e recalcular', DESCARTAR: 'Manter a questão',
  };
  proposta: Proposta = { tipo: '', parecer: '', comunicado: '', alternativa: null, enunciado: null };

  resumo(v: Pick<Previa, 'entregas' | 'aumentos' | 'reducoes'>) {
    return [v.entregas === 1 ? '1 entrega' : v.entregas + ' entregas',
      v.aumentos === 1 ? '1 aumento' : v.aumentos + ' aumentos',
      v.reducoes === 1 ? '1 redução' : v.reducoes + ' reduções'].join(' · ');
  }

  analisar(r: Registro) {
    this.selecionado.set(r.id);
    this.previa.set(null);
    this.proposta = { tipo: '', parecer: r.parecer || '', comunicado: '', alternativa: null, enunciado: r.enunciado };
  }

  simular(r: Registro) {
    return this.executar(async () => {
      const p = this.proposta;
      const pedido = { ...p, alternativa: ['GABARITO','FUTURA'].includes(p.tipo) ? p.alternativa : null,
        enunciado: p.tipo === 'TEXTO' ? p.enunciado : null };
      this.previa.set(await firstValueFrom(this.http.post<Previa>(editorialUrl + '/revisoes/' + r.id + '/simular', pedido)));
    });
  }

  publicar(r: Registro, previa: Previa) {
    return this.executar(async () => {
      await firstValueFrom(this.http.post(editorialUrl + '/revisoes/' + r.id + '/publicar', previa));
      this.relatos.update(lista => lista.filter(item => item.id !== r.id));
      this.aviso.set('Decisão publicada. Consulte o histórico em Resolvidas ou Descartadas.');
      this.salvo.emit();
    });
  }
  estados = ['ABERTA','EM_ANALISE','RESOLVIDA','DESCARTADA'];
  nomes = ['Abertas','Em análise','Resolvidas','Descartadas'];
  estado = 'ABERTA';
  lista: QuestaoBanco[] = [];
  ficha = vazia();
  lote = false;
  get somenteLeitura() { return this.lista.some(q => q.editavel === false); }

  async abrir(lista: QuestaoBanco[], lote = false) {
    this.lista = lista;
    this.lote = lote;
    const q = lista[0];
    this.ficha = lote || !q?.ficha ? vazia() : { ...q.ficha };
    this.modal().nativeElement.showModal();
    this.aviso.set('');
    this.similares.set([]);
    if (!q) await this.carregar();
    else if (!lote && q.enunciado.trim()) {
      await this.executar(async () => {
        this.similares.set(await firstValueFrom(this.http.post<Candidato[]>(editorialUrl + '/semelhantes',
          { texto: q.enunciado, ignorar: q.provaId || q.id })));
      });
    }
  }

  async executar(acao: () => Promise<void>) {
    this.ocupada.set(true);
    this.aviso.set('');
    try { await acao(); }
    catch (e) { this.aviso.set((e as {error?: {message?: string}}).error?.message || 'Não foi possível concluir. Confira os dados e suas permissões e tente novamente.'); }
    finally { this.ocupada.set(false); }
  }

  salvar() {
    return this.executar(async () => {
      await firstValueFrom(this.http.put(editorialUrl, {
        ids: this.lista.map(q => q.id), ficha: this.ficha, lote: this.lote
      }));
      this.salvo.emit();
      this.modal().nativeElement.close();
    });
  }

  carregar() {
    this.historicoAberto.set(false);
    this.selecionado.set(null);
    this.relatos.set([]);
    return this.executar(async () => {
      this.relatos.set(await firstValueFrom(this.http.get<Registro[]>(editorialUrl + '/revisoes',
        { params: { estado: this.estado } })));
    });
  }

  decidir(r: Registro, estado: string) {
    return this.executar(async () => {
      await firstValueFrom(this.http.put(editorialUrl + '/revisoes/' + r.id, { estado, parecer: r.parecer }));
      this.relatos.update(lista => lista.filter(item => item !== r));
      this.salvo.emit();
    });
  }
}
