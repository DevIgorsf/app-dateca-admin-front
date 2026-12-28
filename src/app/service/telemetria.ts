import { HttpContextToken, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { ErrorHandler, inject, provideAppInitializer } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, NavigationStart, Router } from '@angular/router';
import { defer, finalize, tap } from 'rxjs';
import { environment } from '../../environments/environment';

const api = environment.ApiUrl.replace(/\/$/, '');
const operacao = new HttpContextToken(() => crypto.randomUUID());
type Estado = 'INICIO' | 'SUCESSO' | 'FALHA' | 'REJEICAO' | 'ABANDONO';

const LOTE = 20;
const fila: object[] = [];
let espera: ReturnType<typeof setTimeout> | undefined;

/** Manda juntos os sinais dos últimos segundos. Ao sair da página, vai o que estiver na fila. */
export function enviarSinais() {
  clearTimeout(espera);
  espera = undefined;
  while (fila.length) {
    void fetch(api + '/operacao/eventos/lote', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventos: fila.splice(0, LOTE) }),
      keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
    }).catch(() => undefined);
  }
}

function iniciar(etapa: string, id = crypto.randomUUID(), requisicao = crypto.randomUUID()) {
  const inicio = performance.now();
  function enviar(estado: Estado) {
    const ms = Math.min(3600000, Math.round(performance.now() - inicio));
    fila.push({ app: 'PROFESSOR', versao: '2026.12.20', etapa, estado, operacao: id, requisicao, ms });
    if (fila.length >= LOTE) enviarSinais();
    else espera ??= setTimeout(enviarSinais, 2000);
  }
  enviar('INICIO');
  return enviar;
}

function identificar(r: string) {
  if (r === 'POST /login') return 'LOGIN';
  if (/^PUT \/(importacao\/provas\/[^/]+\/rascunho|prova\/admin\/[^/]+\/edicao)$/.test(r)) return 'RASCUNHO';
  if (/^POST \/importacao\/provas(\/rascunhos)?$/.test(r)) return 'ARQUIVO';
  if (/^POST \/(importacao\/provas\/[^/]+\/publicar|prova\/montar|turmas\/[^/]+\/aplicacoes)$/.test(r)) return 'PUBLICACAO';
  if (/^GET \/(prova\/admin\/[^/]+\/relatorio|desempenho\/turma\/topicos)$/.test(r)) return 'RELATORIO';
  return 'REQUISICAO';
}

const pendentes = new Map<string, ReturnType<typeof iniciar>>();

export const telemetria: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(api + '/') || !crypto.randomUUID) return next(req);
  const rota = req.url.slice(api.length).split('?')[0];
  if (rota.startsWith('/operacao')) return next(req);
  return defer(() => {
    const id = req.context.get(operacao);
    const chave = crypto.randomUUID();
    const etapa = identificar(req.method + ' ' + rota);
    const enviar = iniciar(etapa, id, chave);
    let terminou = false;
    return next(req.clone({ setHeaders: { 'X-Request-Id': chave, 'X-Operation-Id': id } })).pipe(
      tap({
        next: evento => {
          if (!(evento instanceof HttpResponse)) return;
          terminou = true;
          const dados = evento.body as { importJobId?: string; status?: string } | null;
          const status = dados?.status;
          if (etapa === 'ARQUIVO' && dados?.importJobId && status && ['PENDENTE', 'EXTRAINDO_TEXTO', 'EXTRAINDO_IA'].includes(status)) {
            const job = dados.importJobId;
            pendentes.set(job, enviar);
            setTimeout(() => {
              if (pendentes.get(job) === enviar) {
                enviar('ABANDONO');
                pendentes.delete(job);
              }
            }, 3600000);
            return;
          }
          const estado = status === 'ERRO' ? 'FALHA' : status === 'CANCELADO' ? 'ABANDONO' : 'SUCESSO';
          if (/^\/importacao\/provas\/[^/]+$/.test(rota) && status && ['AGUARDANDO_REVISAO', 'PUBLICADO', 'ERRO', 'CANCELADO'].includes(status)) {
            const job = rota.split('/')[3];
            pendentes.get(job)?.(estado);
            pendentes.delete(job);
          }
          enviar(etapa === 'ARQUIVO' ? estado : 'SUCESSO');
        },
        error: erro => {
          terminou = true;
          enviar(erro.status >= 400 && erro.status < 500 && erro.status !== 408 && erro.status !== 429 ? 'REJEICAO' : 'FALHA');
        },
      }),
      finalize(() => { if (!terminou) enviar('ABANDONO'); }),
    );
  });
};

export function falhaInicial() {
  if (typeof crypto.randomUUID !== 'function') return;
  iniciar('CARREGAMENTO')('FALHA');
  enviarSinais();
}

class Erros extends ErrorHandler {
  override handleError(error: unknown) {
    if (typeof crypto.randomUUID === 'function') iniciar('JAVASCRIPT')('FALHA');
    super.handleError(error);
  }
}

export const monitoramento = [
  { provide: ErrorHandler, useClass: Erros },
  provideAppInitializer(() => {
    if (!crypto.randomUUID) return;
    window.addEventListener('error', e => iniciar(e.target === window ? 'JAVASCRIPT' : 'CARREGAMENTO')('FALHA'), true);
    window.addEventListener('pagehide', enviarSinais);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') enviarSinais(); });
    window.addEventListener('unhandledrejection', () => iniciar('JAVASCRIPT')('FALHA'));
    const ativas = new Map<number, ReturnType<typeof iniciar>>();
    inject(Router).events.subscribe(e => {
      if (e instanceof NavigationStart) ativas.set(e.id, iniciar('NAVEGACAO'));
      if (e instanceof NavigationEnd || e instanceof NavigationError || e instanceof NavigationCancel || e instanceof NavigationSkipped) {
        ativas.get(e.id)?.(e instanceof NavigationEnd ? 'SUCESSO' : e instanceof NavigationError ? 'FALHA' : 'ABANDONO');
        ativas.delete(e.id);
      }
    });
  }),
];
