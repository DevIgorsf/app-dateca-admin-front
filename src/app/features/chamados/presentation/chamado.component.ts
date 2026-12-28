import { DatePipe, DOCUMENT, KeyValuePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { filter, interval } from 'rxjs';
import { ChamadosFachada } from '../application/chamados.fachada';
import { MOTIVOS, PRIORIDADES, PROXIMOS, recusaDasImagens, STATUS, TEXTO_MAXIMO, TIPOS } from '../domain/chamado';
import { ImagemDoChamadoComponent } from './imagem-do-chamado.component';

/** Atendimento de um chamado: conversa, notas internas, status, prioridade e responsável. */
@Component({
  selector: 'app-chamado',
  imports: [DatePipe, FormsModule, ImagemDoChamadoComponent, KeyValuePipe, RouterLink],
  providers: [ChamadosFachada],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chamado.component.html',
  styleUrl: './chamados.scss',
})
export class ChamadoComponent {
  readonly fachada = inject(ChamadosFachada);

  readonly tipos = TIPOS;
  readonly status = STATUS;
  readonly prioridades = PRIORIDADES;
  readonly motivos = MOTIVOS;
  readonly proximos = PROXIMOS;
  readonly maximo = TEXTO_MAXIMO;
  readonly naOrdem = () => 0;
  readonly texto = signal('');
  readonly aguardar = signal(false);
  readonly nota = signal('');
  readonly imagens = signal<File[]>([]);
  readonly recusa = signal('');
  private id = 0;

  constructor() {
    const documento = inject(DOCUMENT);
    this.fachada.carregarResponsaveis();
    // O aviso de outro chamado pode ser aberto com esta tela já criada.
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(p => {
      this.id = Number(p.get('id'));
      this.fachada.chamado.set(null);
      this.limpar();
      this.nota.set('');
      this.carregar();
    });
    interval(60_000).pipe(filter(() => documento.visibilityState !== 'hidden' && !!this.fachada.chamado()), takeUntilDestroyed())
      .subscribe(() => this.fachada.carregar(this.id, true));
  }

  carregar() {
    this.fachada.carregar(this.id);
  }

  escolher(campo: HTMLInputElement) {
    const juntas = [...this.imagens(), ...Array.from(campo.files ?? [])];
    campo.value = '';
    this.recusa.set(recusaDasImagens(juntas));
    if (!this.recusa()) this.imagens.set(juntas);
  }

  retirar(indice: number) {
    this.recusa.set('');
    this.imagens.update(lista => lista.filter((_, i) => i !== indice));
  }

  async responder() {
    if (await this.fachada.responder(this.texto(), this.aguardar(), this.imagens())) this.limpar();
  }

  async anotar() {
    if (await this.fachada.anotar(this.nota())) this.nota.set('');
  }

  /** O campo volta ao valor do servidor quando a mudança é recusada. */
  async mudar(nome: 'prioridade' | 'responsavel', campo: HTMLSelectElement) {
    const valor = nome === 'responsavel' ? Number(campo.value) || null : campo.value;
    if (await this.fachada.mudar(nome, valor)) return;
    const c = this.fachada.chamado();
    campo.value = nome === 'responsavel' ? String(c?.responsavel?.conta ?? '') : c?.prioridade ?? '';
  }

  private limpar() {
    this.texto.set('');
    this.aguardar.set(false);
    this.imagens.set([]);
    this.recusa.set('');
  }
}
