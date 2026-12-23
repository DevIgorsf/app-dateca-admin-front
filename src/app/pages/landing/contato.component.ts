import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { LeadsService } from '../../service/leads.service';

@Component({
  selector: 'app-contato',
  imports: [FormsModule],
  templateUrl: './contato.component.html',
  styleUrl: './contato.component.scss',
})
export class ContatoComponent {
  private readonly api = inject(LeadsService);
  readonly dias = signal(0);
  readonly erro = signal('');
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  constructor() {
    this.aviso();
  }
  aviso() {
    this.erro.set('');
    this.api
      .aviso()
      .subscribe({
        next: (d) => this.dias.set(d),
        error: () => this.erro.set('Não foi possível carregar o aviso de privacidade.'),
      });
  }
  enviar(form: NgForm) {
    if (form.invalid || this.enviando() || !this.dias()) return;
    this.enviando.set(true);
    this.erro.set('');
    const v = form.value;
    this.api
      .enviar({
        ...v,
        nome: v.nome.trim(),
        instituicao: v.instituicao.trim(),
        email: v.email.trim(),
        dias: this.dias(),
      })
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.enviado.set(true);
          form.resetForm();
        },
        error: (e) => {
          this.enviando.set(false);
          this.erro.set(
            e.status === 429
              ? 'Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.'
              : e.status === 400
                ? 'Confira os dados e atualize a página se o prazo do aviso mudou.'
                : 'Não foi possível confirmar o envio. Tente novamente mais tarde.',
          );
        },
      });
  }
}
