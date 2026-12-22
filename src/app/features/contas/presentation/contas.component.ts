import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ContasFachada } from '../application/contas.fachada';
import { AcaoConta, acoesDaConta, Conta, motivoValido } from '../domain/conta';
import { AcessoDaContaComponent } from '../../planos/presentation/acesso-da-conta.component';

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, AcessoDaContaComponent],
  providers: [ContasFachada],
  templateUrl: './contas.component.html',
  styleUrl: './contas.component.scss',
})
export class ContasComponent {
  readonly contas = inject(ContasFachada);
  readonly ocupado = this.contas.ocupado;
  readonly acoesDaConta = acoesDaConta;
  readonly motivoValido = motivoValido;
  busca = String(history.state?.matricula ?? '');
  perfil = history.state?.matricula ? 'PROFESSOR' : '';
  situacao = '';
  acao: AcaoConta | '' = '';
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

  buscar() {
    this.contas.buscar({ busca: this.busca, perfil: this.perfil, situacao: this.situacao });
  }

  confirmar(acao: AcaoConta, modal: HTMLDialogElement) {
    this.acao = acao;
    this.motivo = '';
    this.contas.erro.set('');
    modal.showModal();
  }

  aplicar(conta: Conta, modal: HTMLDialogElement) {
    if (!this.acao) return;
    this.contas.aplicar(conta, this.acao, this.motivo).subscribe(concluida => {
      if (concluida) modal.close();
    });
  }
}
