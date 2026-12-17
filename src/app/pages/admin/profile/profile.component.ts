import { UserService } from 'src/app/service/auth/user.service';
import { Router } from '@angular/router';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { Professor } from 'src/app/interfaces/professor';
import { NotificationService } from 'src/app/service/notification.service';
import { ProfessorService } from 'src/app/service/professor/professor.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class ProfileComponent implements OnInit {
  private readonly service = inject(ProfessorService);
  private readonly user = inject(UserService);
  private readonly router = inject(Router);
  private readonly feedback = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly dados = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    phone: ['', [Validators.required, Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email]],
  });
  readonly senha = this.fb.group({
    password: ['', [Validators.required, Validators.pattern(/\S/)]],
    confirmation: ['', Validators.required],
  }, {
    validators: group => group.get('password')?.value === group.get('confirmation')?.value
      ? null : { diferentes: true }
  });

  readonly camposSenha: { key: 'password' | 'confirmation'; label: string; placeholder: string; visivel: boolean }[] = [
    { key: 'password', label: 'Nova senha', placeholder: 'Digite a nova senha', visivel: false },
    { key: 'confirmation', label: 'Confirme a nova senha', placeholder: 'Repita a nova senha', visivel: false }
  ];

  perfil?: Professor;
  carregando = true;
  salvando = false;
  alterando = false;

  readonly semMatricula = this.user.administradorSemMatricula;

  ngOnInit() {
    if (this.semMatricula) this.carregando = false;
    else this.carregar();
  }

  carregar() {
    this.carregando = true;
    this.service.getPerfil().pipe(finalize(() => this.carregando = false)).subscribe({
      next: perfil => {
        if (perfil?.id != null) this.preencher(perfil);
      },
      error: () => this.perfil = undefined
    });
  }

  private preencher(perfil: Professor) {
    this.perfil = perfil;
    this.dados.reset({ name: perfil.name ?? '', email: perfil.email ?? '', phone: perfil.phone ?? '' });
  }

  salvar() {
    this.dados.markAllAsTouched();
    if (this.perfil?.id == null || this.dados.invalid || this.salvando || this.dados.pristine) return;
    this.salvando = true;
    this.service.updatePerfil(this.dados.getRawValue())
      .pipe(finalize(() => this.salvando = false)).subscribe({
        next: perfil => {
          this.preencher(perfil);
          this.feedback.success('Dados atualizados.');
        },
        error: () => this.feedback.error('Não foi possível salvar os dados. Tente novamente.')
      });
  }

  alterarSenha() {
    this.senha.markAllAsTouched();
    if (this.senha.invalid || this.alterando) return;
    this.alterando = true;
    this.service.updatePassword(this.senha.controls.password.value)
      .pipe(finalize(() => this.alterando = false)).subscribe({
        next: () => {
          this.senha.reset();
          this.camposSenha.forEach(campo => campo.visivel = false);
          this.user.logout();
          this.feedback.success('Senha alterada. Entre novamente.');
          void this.router.navigate(['/login']);
        },
        error: () => this.feedback.error('Não foi possível alterar a senha. Tente novamente.')
      });
  }
}
