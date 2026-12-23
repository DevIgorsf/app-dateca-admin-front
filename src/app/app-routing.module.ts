import { NgModule } from '@angular/core';
import { SigninComponent } from './pages/signin/signin.component';
import { AuthGuard } from './service/auth/auth.guard';
import { LoginGuard } from './service/auth/login.guard';
import { RouterModule, Routes } from '@angular/router';


export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canMatch: [LoginGuard],
    title: 'DATECA | Provas e revisão para turmas',
    loadComponent: () => import('./pages/landing/landing.component').then(m => m.LandingComponent)
  },
  {
    path: 'convite',
    title: 'DATECA | Convite',
    loadComponent: () => import('./features/instituicoes/presentation/convite-publico.component').then(m => m.ConvitePublicoComponent),
  },
  {
    path: 'recuperar-senha',
    title: 'DATECA | Definir senha',
    loadComponent: () => import('./pages/signin/definir-senha.component').then(m => m.DefinirSenhaComponent),
  },
  {
    path: 'login',
    title: 'Dateca Professor',
    component: SigninComponent,
    canMatch: [LoginGuard]
  },
  {
    path: 'admin',
    pathMatch: 'full',
    redirectTo: 'admin/dashboard'
  },
  {
    path: 'admin',
    loadChildren: () => import('./pages/admin/admin.module').then((m) => m.AdminModule),
    canMatch: [AuthGuard]
  },

];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
