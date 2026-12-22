import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FaculdadesFachada } from '../application/faculdades.fachada';
import { DadosDaFaculdade, dadosDe, FaculdadeDoCatalogo, UFS } from '../domain/faculdade';

const VAZIA: DadosDaFaculdade = { nome: '', sigla: null, cidade: null, uf: null };

@Component({
  selector: 'app-faculdades',
  imports: [FormsModule, DatePipe],
  providers: [FaculdadesFachada],
  templateUrl: './faculdades.component.html',
  styleUrl: './faculdades.component.scss',
})
export class FaculdadesComponent {
  readonly faculdades = inject(FaculdadesFachada);
  readonly ufs = UFS;
  readonly filtro = signal('');
  readonly visiveis = computed(() => {
    const termo = normalizar(this.filtro());
    if (!termo) return this.faculdades.ativas();
    return this.faculdades.ativas().filter(f => [f.nome, f.sigla, f.cidade].some(v => normalizar(v ?? '').includes(termo)));
  });
  nova: DadosDaFaculdade = { ...VAZIA };
  editando: FaculdadeDoCatalogo | null = null;
  rascunho: DadosDaFaculdade = { ...VAZIA };
  juntando: FaculdadeDoCatalogo | null = null;

  constructor() {
    this.faculdades.carregar();
  }

  criar() {
    if (this.faculdades.criar(this.nova)) this.nova = { ...VAZIA };
  }

  lugar(f: FaculdadeDoCatalogo) {
    return [f.cidade, f.uf].filter(Boolean).join('/') || '—';
  }

  juntar(origem: FaculdadeDoCatalogo, destino: string) {
    const alvo = this.faculdades.ativas().find(a => a.id === Number(destino));
    if (alvo) this.faculdades.juntar(origem, alvo);
  }

  abrirEdicao(f: FaculdadeDoCatalogo, modal: HTMLDialogElement) {
    this.editando = f;
    this.rascunho = dadosDe(f);
    modal.showModal();
  }

  salvarEdicao(modal: HTMLDialogElement) {
    if (this.editando && this.faculdades.editar(this.editando, this.rascunho)) modal.close();
  }

  abrirJuncao(f: FaculdadeDoCatalogo, modal: HTMLDialogElement) {
    this.juntando = f;
    modal.showModal();
  }

  confirmarJuncao(modal: HTMLDialogElement, destino: string) {
    if (!this.juntando) return;
    modal.close();
    this.juntar(this.juntando, destino);
  }
}

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
