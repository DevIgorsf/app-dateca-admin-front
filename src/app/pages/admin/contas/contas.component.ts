import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from 'src/environments/environment';

interface Conta {
  id: number;
  perfil: string;
  situacao: string;
  matricula: string | null;
  email: string | null;
  vinculo: boolean;
  convite: boolean;
  revisao: number;
}
interface Ficha {
  conta: Conta;
  restricao: string | null;
  historico: { autor: number; acao: string; motivo: string; anterior: string; posterior: string; data: string; correlacao: string }[];
}

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './contas.component.html',
  styleUrl: './contas.component.scss',
})
export class ContasComponent {
  private http = inject(HttpClient);
  private url = environment.ApiUrl + '/contas';
  busca = String(history.state?.matricula ?? '');
  perfil = history.state?.matricula ? 'PROFESSOR' : '';
  situacao = '';
  pagina = 0;
  filtros = { busca: '', perfil: '', situacao: '' };
  lista = signal<Conta[]>([]);
  ficha = signal<Ficha | null>(null);
  ocupado = signal(false);
  aviso = signal('');
  erro = signal('');
  acao = '';
  motivo = '';
  readonly nomes: Record<string,string> = {
    STUDENT: 'Aluno', PROFESSOR: 'Professor', ATIVA: 'Ativa', BLOQUEADA: 'Bloqueada', PENDENTE: 'Convite pendente',
    REVOGAR: 'Revogar sessões', BLOQUEAR: 'Bloquear acesso', DESBLOQUEAR: 'Desbloquear acesso',
    CONVIDAR: 'Reenviar convite', RECUPERAR: 'Enviar recuperação de senha',
  };
  readonly efeitos: Record<string,string> = {
    REVOGAR: 'As sessões e os links anteriores serão invalidados. O usuário precisará entrar novamente ou solicitar outro convite.',
    BLOQUEAR: 'A conta perderá o acesso imediatamente. As sessões e os links serão invalidados. O histórico será preservado.',
    DESBLOQUEAR: 'O bloqueio administrativo será removido. Sessões antigas continuarão inválidas.',
    CONVIDAR: 'O convite anterior será invalidado. O novo link de uso único valerá por 24 horas.',
    RECUPERAR: 'O usuário receberá um link de uso único válido por 15 minutos. As sessões serão encerradas quando a senha mudar.',
  };

  constructor() { this.buscar(); }

  buscar(pagina = 0, nova = true) {
    if (this.ocupado()) return;
    if (nova) {
      this.filtros = { busca: this.busca.trim(), perfil: this.perfil, situacao: this.situacao };
      this.ficha.set(null);
      this.aviso.set('');
    }
    this.ocupado.set(true);
    const params = { ...this.filtros, pagina };
    this.http.get<Conta[]>(this.url, { params }).subscribe({
      next: contas => {
        this.lista.set(contas);
        this.pagina = pagina;
        this.ocupado.set(false);
      },
      error: () => { this.lista.set([]); this.falha(); },
    });
  }

  abrir(id: number) {
    this.ocupado.set(true);
    this.ficha.set(null);
    this.aviso.set('');
    this.http.get<Ficha>(this.url + '/' + id).subscribe({
      next: ficha => { this.ficha.set(ficha); this.ocupado.set(false); },
      error: () => this.falha(),
    });
  }

  confirmar(acao: string, modal: HTMLDialogElement) {
    this.acao = acao;
    this.motivo = '';
    this.erro.set('');
    modal.showModal();
  }

  aplicar(conta: Conta, modal: HTMLDialogElement) {
    if (this.ocupado() || this.motivo.trim().length < 5) return;
    this.ocupado.set(true);
    this.http.post<Ficha>(this.url + '/' + conta.id, {
      acao: this.acao, motivo: this.motivo.trim(), confirmar: true, revisao: conta.revisao,
    }).subscribe({
      next: ficha => {
        modal.close();
        this.ficha.set(ficha);
        this.ocupado.set(false);
        this.aviso.set('Ação registrada na conta #' + conta.id + '.');
        this.buscar(this.pagina, false);
      },
      error: e => {
        this.erro.set([409,502].includes(e.status) && typeof e.error === 'string' ? e.error : 'Não foi possível concluir. Atualize a ficha antes de tentar novamente.');
        this.ocupado.set(false);
      },
    });
  }

  private falha() {
    this.ocupado.set(false);
    this.aviso.set('Não foi possível consultar as contas. Tente novamente.');
  }
}
