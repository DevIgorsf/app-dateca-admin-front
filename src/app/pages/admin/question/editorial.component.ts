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
interface Registro {
  id: number; questao: string; titulo: string; provaId: string | null; enunciado: string;
  motivo: string; descricao: string; parecer: string | null;
}
const vazia = () => ({ disciplina: '', especialidade: '', assunto: '', resolucao: '', referencia: '' });

@Component({
  selector: 'app-editorial',
  imports: [FormsModule, RouterLink],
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
    catch { this.aviso.set('Não foi possível concluir. Confira os dados e suas permissões e tente novamente.'); }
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
