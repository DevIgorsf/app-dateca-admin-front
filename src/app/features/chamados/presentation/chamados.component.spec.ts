import { Type } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { environment } from 'src/environments/environment';
import { Chamado, parametrosDaFila } from '../domain/chamado';
import { ChamadoComponent } from './chamado.component';
import { ContadorDeChamadosComponent } from './contador-de-chamados.component';
import { FilaDeChamadosComponent } from './fila-de-chamados.component';

const API = environment.ApiUrl + '/admin/chamados';
const chamado: Chamado = {
  id: 7, tipo: 'ERRO_QUESTAO', status: 'EM_ANALISE', prioridade: 'NORMAL', revisao: 4,
  aluno: { conta: 1, nome: 'Ana', matricula: '123', email: 'ana@example.org' }, responsavel: null, motivo: 'GABARITO',
  questao: { id: 'q', prova: 'p', titulo: 'ENARE', numero: 3, trecho: 'Paciente' }, outrosAbertos: 2, gabaritoRetido: true,
  situacaoDaCorrecao: 'ABERTA', tecnicos: { rota: null, navegador: null, tela: null, versaoApp: null },
  criadoEm: '2026-12-28T12:00:00Z', resolvidoEm: null, historico: [{ anterior: null, novo: 'ABERTO', autor: 'Ana', data: '2026-12-28T12:00:00Z' }],
  mensagens: [
    { id: 1, daAdministracao: false, interna: false, autor: 'Ana', texto: '<img src=x onerror=alert(1)>', criadaEm: '2026-12-28T12:00:00Z', anexos: [] },
    { id: 2, daAdministracao: true, interna: true, autor: 'Equipe', texto: 'Conferir fonte', criadaEm: '2026-12-28T13:00:00Z', anexos: [] },
  ],
};

describe('Chamados no painel', () => {
  let http: HttpTestingController;
  let tela: HTMLElement;
  let atualizar: () => Promise<void>;
  let consulta: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  function criar<T>(componente: Type<T>, filtros: Record<string, string> = {}): ComponentFixture<T> {
    consulta = new BehaviorSubject(convertToParamMap(filtros));
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ActivatedRoute, useValue: { queryParamMap: consulta, paramMap: new BehaviorSubject(convertToParamMap({ id: '7' })) } }] });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(componente);
    tela = fixture.nativeElement;
    atualizar = async () => {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
      fixture.detectChanges();
    };
    fixture.detectChanges();
    return fixture;
  }
  const botao = (texto: string) => [...tela.querySelectorAll('button')].find(b => b.textContent!.trim() === texto)!;
  function escrever(nome: string, texto: string) {
    const campo = tela.querySelector<HTMLTextAreaElement>(`textarea[name=${nome}]`)!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
  }

  afterEach(() => http?.verify());

  it('monta só os filtros preenchidos, e o menu mostra os abertos', async () => {
    expect(parametrosDaFila({ tipo: 'ERRO_QUESTAO', responsavel: 'sem', busca: ' ', page: '2' }))
      .toEqual({ tipo: 'ERRO_QUESTAO', semResponsavel: 'true', page: '2' });
    criar(ContadorDeChamadosComponent);
    await atualizar();
    http.expectOne(API + '/contagem').flush({ abertos: 120 });
    await atualizar();
    expect(tela.textContent).toContain('99+');
  });

  it('a fila usa os filtros do endereço, e filtrar volta à primeira página', async () => {
    criar(FilaDeChamadosComponent, { status: 'ABERTO', page: '1' });
    const navegar = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    http.expectOne(API + '/responsaveis').flush([{ conta: 9, nome: 'Equipe' }]);
    http.expectOne(API + '?status=ABERTO&page=1').flush({ totalElements: 21, content: [{ id: 7, tipo: 'ERRO_QUESTAO', status: 'ABERTO',
      prioridade: 'ALTA', aluno: 'Ana', responsavel: null, trecho: 'Letra C', criadoEm: chamado.criadoEm, atualizadoEm: chamado.criadoEm }] });
    await atualizar();
    expect(tela.querySelector('tbody')!.textContent).toContain('Letra C');
    expect(tela.querySelector('tbody a')!.getAttribute('href')).toBe('/admin/chamados/7?status=ABERTO&page=1');
    const tipo = tela.querySelectorAll('select')[0];
    tipo.value = 'DUVIDA_PLATAFORMA';
    tipo.dispatchEvent(new Event('change'));
    expect(navegar.calls.mostRecent().args[1]!.queryParams).toEqual({ tipo: 'DUVIDA_PLATAFORMA', page: null });
    consulta.next(convertToParamMap({ tipo: 'DUVIDA_PLATAFORMA' }));
    http.expectOne(API + '?tipo=DUVIDA_PLATAFORMA').flush(null, { status: 500, statusText: 'x' });
    await atualizar();
    expect(tela.querySelector('[role=alert]')!.textContent).toContain('Não foi possível carregar');
  });

  async function abrir(dados: Partial<Chamado> = {}) {
    criar(ChamadoComponent);
    http.expectOne(API + '/responsaveis').flush([{ conta: 9, nome: 'Equipe' }]);
    http.expectOne(API + '/7').flush({ ...chamado, ...dados });
    await atualizar();
  }

  it('mostra a conversa como texto, a nota interna marcada e os alertas da questão', async () => {
    await abrir();
    expect(tela.querySelector('.conversa img')).toBeNull();
    expect(tela.querySelector('.interna')!.textContent).toContain('Nota interna');
    expect(tela.textContent).toContain('Há mais 2 chamados abertos');
    expect(tela.textContent).toContain('ainda está protegido');
    expect(tela.querySelector('a[href="/admin/prova/p"]')).toBeTruthy();
    expect(botao('Resolver')).toBeTruthy();
    expect(botao('Iniciar análise')).toBeUndefined();
  });

  it('responde, preserva o texto na falha e limpa no sucesso', async () => {
    await abrir();
    escrever('resposta', 'Corrigido');
    await atualizar();
    botao('Responder').click();
    http.expectOne(API + '/7/mensagens').flush(null, { status: 500, statusText: 'x' });
    await atualizar();
    expect(tela.querySelector<HTMLTextAreaElement>('textarea[name=resposta]')!.value).toBe('Corrigido');
    botao('Responder').click();
    const pedido = http.expectOne(API + '/7/mensagens');
    expect(JSON.parse(await (pedido.request.body.get('dados') as Blob).text())).toEqual({ texto: 'Corrigido', aguardarAluno: false });
    pedido.flush({ ...chamado, revisao: 5 });
    await atualizar();
    expect(tela.querySelector<HTMLTextAreaElement>('textarea[name=resposta]')!.value).toBe('');
  });

  it('muda com a revisão lida, e a recusa devolve o campo ao valor do servidor', async () => {
    await abrir();
    const prioridade = tela.querySelector<HTMLSelectElement>('aside select')!;
    prioridade.value = 'URGENTE';
    prioridade.dispatchEvent(new Event('change'));
    const pedido = http.expectOne({ method: 'PUT', url: API + '/7/prioridade' });
    expect(pedido.request.body).toEqual({ prioridade: 'URGENTE', revisao: 4 });
    pedido.flush({ message: 'O chamado mudou enquanto você o lia.' }, { status: 409, statusText: 'x' });
    await atualizar();
    expect(prioridade.value).toBe('NORMAL');
    expect(tela.querySelector('[role=alert]')!.textContent).toContain('mudou enquanto');
  });

  it('o resolvido não aceita resposta, mas aceita nota', async () => {
    await abrir({ status: 'RESOLVIDO', resolvidoEm: '2026-12-28T15:00:00Z' });
    expect(tela.querySelector('textarea[name=resposta]')).toBeNull();
    escrever('nota', 'Avisar a equipe');
    await atualizar();
    botao('Salvar nota').click();
    const pedido = http.expectOne({ method: 'POST', url: API + '/7/notas' });
    expect(pedido.request.body).toEqual({ texto: 'Avisar a equipe' });
    pedido.flush({ ...chamado, status: 'RESOLVIDO' });
    await atualizar();
    expect(tela.querySelector<HTMLTextAreaElement>('textarea[name=nota]')!.value).toBe('');
  });
});
