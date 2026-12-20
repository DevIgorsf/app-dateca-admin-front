import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, merge, of, switchMap, timer } from 'rxjs';
import { environment } from 'src/environments/environment';

interface Linha {
  nome: string;
  inicios: number;
  sucessos: number;
  falhas: number;
  rejeicoes: number;
  abandonos: number;
  p95: number | null;
}
interface Painel {
  ambiente: string;
  coleta: string;
  desde: string;
  grafana: string;
  fila: number | null;
  ultimaTarefa: string | null;
  aplicacoes: { app: string; versao: string; ultima: string; parcial: boolean; linhas: Linha[] }[];
  sondas: { app: string; data: string; falhasSeguidas: number; responsavel: string; procedimento: string }[];
  recentes: { app: string; nome: string; estado: string; data: string; operacao: string; requisicao: string }[];
}

@Component({
  standalone: true,
  imports: [DatePipe],
  templateUrl: './operacao.component.html',
  styleUrl: './operacao.component.scss',
})
export class OperacaoComponent {
  private http = inject(HttpClient);
  private atualizar = new Subject<void>();
  readonly dados = signal<Painel | null>(null);
  readonly erro = signal(false);
  readonly nomes: Record<string, string> = {
    PROFESSOR: 'Professor', ALUNO: 'Aluno', API: 'API', COBRANCA: 'Cobrança',
    CARREGAMENTO: 'Carregamento', JAVASCRIPT: 'JavaScript', NAVEGACAO: 'Navegação',
    LOGIN: 'Login', RASCUNHO: 'Rascunho', ARQUIVO: 'Arquivo', PUBLICACAO: 'Publicação',
    RELATORIO: 'Relatório', INICIO: 'Início', SALVAMENTO: 'Salvamento', RETOMADA: 'Retomada',
    ENVIO: 'Envio', RESULTADO: 'Resultado', REQUISICAO: 'Outras requisições',
    FALHA: 'Falha', REJEICAO: 'Rejeição', ABANDONO: 'Abandono',
  };
  app = '';
  minutos = '60';

  constructor() {
    merge(timer(0, 60000), this.atualizar).pipe(
      switchMap(() => this.http.get<Painel>(environment.ApiUrl + '/operacao', {
        params: { minutos: this.minutos, ...(this.app ? { app: this.app } : {}) },
      }).pipe(catchError(() => of(null)))),
      takeUntilDestroyed(),
    ).subscribe(p => {
      this.erro.set(!p);
      this.dados.set(p);
    });
  }

  carregar(app: string, minutos: string) {
    this.app = app;
    this.minutos = minutos;
    this.atualizar.next();
  }

  sonda(p: Painel, app: string) {
    return p.sondas.find(s => s.app === app && Date.parse(p.coleta) - Date.parse(s.data) < 660000);
  }

  falhas(linhas: Linha[]) {
    return linhas.reduce((total, l) => total + l.falhas, 0);
  }
}
