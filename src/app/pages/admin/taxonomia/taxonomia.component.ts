import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';

interface Termo { id: number; nivel: string; nome: string; nomes: string[] }
interface Catalogo { versao: number; termos: Termo[] }
interface Mescla { origem: number; destino: number; versao: number; fichas: number; respostas: number }

@Component({
  selector: 'app-taxonomia',
  imports: [FormsModule, RouterLink],
  templateUrl: './taxonomia.component.html',
  styleUrl: './taxonomia.component.scss',
})
export class TaxonomiaComponent {
  private http = inject(HttpClient);
  private api = environment.ApiUrl + '/taxonomia';
  readonly niveis = [
    { id: 'DISCIPLINA', nome: 'Disciplinas' }, { id: 'ESPECIALIDADE', nome: 'Especialidades' },
    { id: 'ASSUNTO', nome: 'Assuntos' },
  ];
  catalogo = signal<Catalogo>({ versao: 0, termos: [] });
  nivel = signal('DISCIPLINA');
  busca = signal('');
  selecionado = signal<number | null>(null);
  destino = signal<number | null>(null);
  previa = signal<Mescla | null>(null);
  ocupado = signal(false);
  aviso = signal('');
  erro = signal('');
  novo = '';
  nome = '';
  termos = computed(() => this.catalogo().termos.filter(t => t.nivel === this.nivel()));
  visiveis = computed(() => {
    const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const busca = normalizar(this.busca().trim());
    return this.termos().filter(t => t.nomes.some(n => normalizar(n).includes(busca)));
  });
  atual = computed(() => this.termos().find(t => t.id === this.selecionado()));
  alvo = computed(() => this.termos().find(t => t.id === this.destino()));

  constructor() { void this.carregar(); }

  selecionar(id: number | null) {
    this.selecionado.set(id);
    this.destino.set(null);
    this.previa.set(null);
    this.nome = '';
    this.aviso.set('');
    this.erro.set('');
  }

  trocar(nivel: string) {
    this.nivel.set(nivel);
    this.busca.set('');
    this.novo = '';
    this.selecionar(null);
  }

  async carregar(caminho = '', dados?: object, mensagem = '') {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.aviso.set('');
    try {
      if (dados) {
        await firstValueFrom(this.http.post(this.api + caminho, dados));
        this.selecionar(this.previa()?.destino ?? this.selecionado());
        this.novo = '';
        this.busca.set('');
        this.aviso.set(mensagem);
      }
      this.catalogo.set(await firstValueFrom(this.http.get<Catalogo>(this.api)));
    } catch (e) {
      this.previa.set(null);
      this.erro.set((e as { error?: {message?: string} }).error?.message || 'Não foi possível atualizar o catálogo. Tente novamente.');
    } finally { this.ocupado.set(false); }
  }

  async simular() {
    const origem = this.selecionado(), destino = this.destino();
    if (!origem || !destino || this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.aviso.set('');
    try {
      this.previa.set(await firstValueFrom(this.http.get<Mescla>(this.api + '/simular', { params: { origem, destino } })));
    } catch {
      this.erro.set('Não foi possível simular a mesclagem. Atualize o catálogo.');
    } finally { this.ocupado.set(false); }
  }
}
