import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { contaValida, emailValido, impedimento, Minha, Pessoas, textoVagas } from '../domain/pessoas';
import { ConvitesDaContaComponent } from './convites-da-conta.component';
import { MinhaInstituicaoComponent } from './minha-instituicao.component';
import { TurmasDaInstituicaoComponent } from './turmas-da-instituicao.component';
import { adesaoGeral, DetalheDaTurma, entregas, TurmaDaInstituicao } from '../domain/turmas';

const API = environment.ApiUrl;
const pessoas: Pessoas = {
  instituicao: 3, nome: 'Hospital Escola', situacao: 'ATIVA', professores: { total: 2, ocupadas: 2 }, alunos: { total: 30, ocupadas: 1 },
  contratoAte: '2027-11-30',
  membros: [
    { id: 4, papel: 'GESTOR', nome: 'Gestora', email: 'gestora@hospital.org', entrouEm: '2026-12-02T12:00:00Z' },
    { id: 5, papel: 'PROFESSOR', nome: 'Paulo', email: 'paulo@hospital.org', entrouEm: '2026-12-03T12:00:00Z' },
  ],
  convites: [
    { id: 8, papel: 'PROFESSOR', email: 'prof@hospital.org', estado: 'PENDENTE', criadoEm: '2026-12-20T12:00:00Z', expiraEm: '2026-12-27T12:00:00Z' },
    { id: 9, papel: 'ALUNO', email: 'ana@hospital.org', estado: 'VENCIDO', criadoEm: '2026-12-01T12:00:00Z', expiraEm: '2026-12-08T12:00:00Z' },
  ],
};

async function estabilizar(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

function botao(tela: HTMLElement, texto: string, dentro = 'body') {
  const raiz = dentro === 'body' ? tela : tela.querySelector(dentro)!;
  return [...raiz.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
}

async function digitar(fixture: ComponentFixture<unknown>, nome: string, valor: string) {
  const campo = (fixture.nativeElement as HTMLElement).querySelector(`[name=${nome}]`) as HTMLInputElement | HTMLSelectElement;
  campo.value = valor;
  campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
  await estabilizar(fixture);
}

describe('MinhaInstituicaoComponent', () => {
  let fixture: ComponentFixture<MinhaInstituicaoComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [MinhaInstituicaoComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(MinhaInstituicaoComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  async function abrir(p: Pessoas = pessoas) {
    http.expectOne({ method: 'GET', url: API + '/gestao' }).flush(p);
    await estabilizar(fixture);
    http.expectOne(API + '/turmas/instituicao/placar').flush({ instituicao: 3, nome: 'Hospital', inicio: '2026-12-21', fim: '2026-12-27', turmas: [] });
    http.expectOne(API + '/turmas/instituicao').flush([]);
    await estabilizar(fixture);
  }

  it('mostra vagas, participantes e convites e convida um aluno pela rota do gestor', async () => {
    await abrir();
    expect(tela.querySelector('h1')?.textContent).toContain('Hospital Escola');
    expect(tela.textContent).toContain('Professores 2 de 2 ocupadas');
    expect(tela.textContent).toContain('Alunos 1 de 30 ocupadas');
    expect(tela.textContent).toContain('Paulo');
    expect(tela.textContent).toContain('Vencido');
    expect(tela.querySelectorAll('.pessoa button').length).toBe(3);

    await digitar(fixture, 'papel', 'PROFESSOR');
    expect(tela.textContent).toContain('Todas as vagas de professor estão ocupadas ou reservadas.');
    expect(botao(tela, 'Convidar').disabled).toBeTrue();
    await digitar(fixture, 'papel', 'ALUNO');
    await digitar(fixture, 'email', ' Bia@Hospital.org ');
    botao(tela, 'Convidar').click();
    const pedido = http.expectOne({ method: 'POST', url: API + '/gestao/convites' });
    expect(pedido.request.body).toEqual({ email: 'Bia@Hospital.org', papel: 'ALUNO' });
    pedido.flush({ ...pessoas, alunos: { total: 30, ocupadas: 2 } });
    await estabilizar(fixture);
    expect(tela.textContent).toContain('Convite enviado para bia@hospital.org. Ele vale por 7 dias.');
    expect((tela.querySelector('[name=email]') as HTMLInputElement).value).toBe('');
  });

  it('cancela convite e remove participante depois de confirmar', async () => {
    await abrir();
    botao(tela, 'Cancelar', '.pessoa:nth-of-type(3)').click();
    http.expectOne({ method: 'POST', url: API + '/gestao/convites/8/cancelar' }).flush({ ...pessoas, convites: [] });
    await estabilizar(fixture);
    expect(tela.textContent).toContain('Convite cancelado. A vaga foi liberada.');

    botao(tela, 'Remover', 'app-pessoas-instituicao').click();
    await estabilizar(fixture);
    const dialogo = tela.querySelector('dialog[open]') as HTMLDialogElement;
    expect(dialogo.textContent).toContain('Gestora (gestora@hospital.org) deixa de participar como gestor.');
    botao(tela, 'Remover', 'dialog[open]').click();
    const pedido = http.expectOne({ method: 'POST', url: API + '/gestao/membros/4/remover' });
    pedido.flush({ message: 'Para deixar a gestão, use Sair da instituição.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar(fixture);
    expect(dialogo.open).toBeTrue();
    expect(dialogo.textContent).toContain('Para deixar a gestão, use Sair da instituição.');
  });

  it('sem instituição, explica e mostra os convites recebidos', async () => {
    http.expectOne(API + '/gestao').flush({ message: 'Sua conta não gerencia nenhuma instituição. Peça um convite à administração.' },
      { status: 403, statusText: 'Forbidden' });
    await estabilizar(fixture);
    expect(tela.querySelector('[role=alert]')?.textContent).toContain('Sua conta não gerencia nenhuma instituição.');
    const minha: Minha = { participacao: null, convites: [{ id: 2, instituicao: 'Hospital Escola', papel: 'GESTOR', expiraEm: '2026-12-27T12:00:00Z' }] };
    http.expectOne(API + '/convites').flush(minha);
    await estabilizar(fixture);
    botao(tela, 'Aceitar').click();
    http.expectOne({ method: 'POST', url: API + '/convites/2/aceitar' }).flush({
      participacao: { instituicao: 3, nome: 'Hospital Escola', papel: 'GESTOR', desde: '2026-12-22T12:00:00Z', acessoAte: null }, convites: [],
    });
    await estabilizar(fixture);
    await abrir();
    expect(tela.querySelector('h1')?.textContent).toContain('Hospital Escola');
  });

  it('sai da gestão depois de confirmar', async () => {
    await abrir();
    botao(tela, 'Sair da gestão').click();
    await estabilizar(fixture);
    botao(tela, 'Sair', 'dialog[open]').click();
    http.expectOne({ method: 'POST', url: API + '/convites/sair' })
      .flush({ message: 'Você é o único gestor. Convide outro gestor antes de sair.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar(fixture);
    expect(tela.querySelector('dialog[open]')?.textContent).toContain('Você é o único gestor.');
    // Depois de um erro, a situação da conta é relida.
    http.expectOne(API + '/convites').flush({ participacao: null, convites: [] });
  });
});

describe('ConvitesDaContaComponent', () => {
  it('mostra a participação e pede confirmação para sair', async () => {
    TestBed.configureTestingModule({ imports: [ConvitesDaContaComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(ConvitesDaContaComponent);
    const http = TestBed.inject(HttpTestingController);
    const tela: HTMLElement = fixture.nativeElement;
    http.expectOne(API + '/convites').flush({
      participacao: { instituicao: 3, nome: 'Hospital Escola', papel: 'PROFESSOR', desde: '2026-12-02T12:00:00Z', acessoAte: '2027-06-30' },
      convites: [{ id: 6, instituicao: 'Clínica Dois', papel: 'PROFESSOR', expiraEm: '2026-12-27T12:00:00Z' }],
    });
    await estabilizar(fixture);
    expect(tela.textContent).toContain('Você participa de Hospital Escola como professor desde 02/12/2026.');
    expect(tela.textContent).toContain('sem limite, até 30/06/2027.');
    expect(botao(tela, 'Aceitar').disabled).toBeTrue();
    expect(tela.textContent).toContain('Para aceitar, saia antes da instituição atual.');
    botao(tela, 'Sair da instituição').click();
    await estabilizar(fixture);
    botao(tela, 'Sair').click();
    http.expectOne({ method: 'POST', url: API + '/convites/sair' }).flush({ participacao: null, convites: [] });
    await estabilizar(fixture);
    expect(tela.textContent).toContain('Você saiu da instituição.');
    http.verify();
  });

  it('não aparece sem convite nem instituição', async () => {
    TestBed.configureTestingModule({ imports: [ConvitesDaContaComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(ConvitesDaContaComponent);
    TestBed.inject(HttpTestingController).expectOne(API + '/convites').flush({ participacao: null, convites: [] });
    await estabilizar(fixture);
    expect((fixture.nativeElement as HTMLElement).querySelector('section')).toBeNull();
  });
});

describe('regras de convite', () => {
  it('confere e-mail, vagas e a conta criada pelo link como a API', () => {
    expect(emailValido(' Ana@Hospital.org ')).toBeTrue();
    expect(emailValido('ana@hospital')).toBeFalse();
    expect(emailValido('ana hospital.org')).toBeFalse();
    expect(impedimento(pessoas, 'PROFESSOR')).toContain('ocupadas');
    expect(impedimento(pessoas, 'ALUNO')).toBe('');
    expect(impedimento({ ...pessoas, alunos: null }, 'ALUNO')).toContain('Sem contrato vigente');
    expect(impedimento({ ...pessoas, alunos: null, situacao: 'INATIVA' }, 'GESTOR')).toBe('A instituição está inativa.');
    expect(impedimento({ ...pessoas, alunos: null }, 'GESTOR')).toBe('');
    expect(textoVagas({ total: 1, ocupadas: 0 })).toBe('0 de 1 ocupada');
    const conta = { nome: 'Paula', telefone: '11999990000', matricula: '2027001', senha: 'senha-bem-comprida', confirmacao: 'senha-bem-comprida' };
    expect(contaValida(conta, 'PROFESSOR')).toBeTrue();
    expect(contaValida({ ...conta, matricula: '12a' }, 'PROFESSOR')).toBeFalse();
    expect(contaValida({ ...conta, matricula: '', telefone: '' }, 'GESTOR')).toBeTrue();
    expect(contaValida({ ...conta, confirmacao: 'outra-senha-longa' }, 'GESTOR')).toBeFalse();
    expect(contaValida({ ...conta, senha: 'curta', confirmacao: 'curta' }, 'GESTOR')).toBeFalse();
  });
});

const lista: TurmaDaInstituicao[] = [
  { turma: { id: 't1', nome: 'R1 Clínica', disciplina: 'Clínica médica', periodo: '2027', ativa: true }, professor: 'Paulo', alunos: 2 },
  { turma: { id: 't2', nome: 'R2 Cirurgia', disciplina: 'Cirurgia', periodo: '2026', ativa: false }, professor: 'Paulo', alunos: 1 },
];
const detalhe: DetalheDaTurma = {
  turma: lista[0].turma,
  alunos: [{ id: 'a1', nome: 'Ana' }, { id: 'a2', nome: 'Bia' }],
  historico: [{ nome: 'Bia', entrada: true, data: '2026-12-20T12:00:00Z' }],
  aplicacoes: [
    { id: 'p1', titulo: 'Simulado 1', status: 'Encerrado', abertura: '2026-12-01', encerramento: '2026-12-10', elegiveis: 2,
      entregas: 1, ausentes: 1, adesao: 50, participantes: [{ id: 'a1', nome: 'Ana', situacao: 'ENTREGUE' }, { id: 'a2', nome: 'Bia', situacao: 'AUSENTE' }] },
    { id: 'p2', titulo: 'Simulado 2', status: 'Ativo', abertura: null, encerramento: null, elegiveis: 2,
      entregas: 2, ausentes: 0, adesao: 100, participantes: [] },
  ],
};

describe('TurmasDaInstituicaoComponent', () => {
  it('lista as turmas e abre o relatório de entregas, só para leitura', async () => {
    TestBed.configureTestingModule({ imports: [TurmasDaInstituicaoComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(TurmasDaInstituicaoComponent);
    const http = TestBed.inject(HttpTestingController);
    const tela: HTMLElement = fixture.nativeElement;
    http.expectOne(API + '/turmas/instituicao/placar').flush('', { status: 500, statusText: 'Erro' });
    http.expectOne(API + '/turmas/instituicao').flush(lista);
    await estabilizar(fixture);
    expect(tela.textContent).not.toContain('Placar da semana');
    expect(tela.textContent).toContain('Clínica médica · 2027 · Paulo · 2 alunos');
    expect(tela.textContent).toContain('Cirurgia · 2026 · Paulo · 1 aluno · Arquivada');
    (tela.querySelector('button.turma') as HTMLButtonElement).click();
    http.expectOne(API + '/turmas/t1').flush(detalhe);
    await estabilizar(fixture);
    expect(tela.textContent?.replace(/\s+/g, ' ')).toContain('2 alunos matriculados · 2 provas aplicadas · 75% das entregas esperadas');
    expect(tela.textContent).toContain('1 de 2 entregas · 50% de adesão · 1 ausência');
    expect(tela.textContent).toContain('Bia · Ausente');
    expect([...tela.querySelectorAll('button:not(.turma)')].map(b => b.textContent?.trim())).withContext('só leitura').toEqual(['Atualizar']);
    http.verify();
  });

  it('mostra o placar da semana pelos pontos por aluno', async () => {
    TestBed.configureTestingModule({ imports: [TurmasDaInstituicaoComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(TurmasDaInstituicaoComponent);
    const http = TestBed.inject(HttpTestingController);
    const tela: HTMLElement = fixture.nativeElement;
    const linha = { turma: 't1', professor: 'Paulo', acertos: 0, pontos: 0, meta: 60 };
    http.expectOne(API + '/turmas/instituicao/placar').flush({ instituicao: 3, nome: 'Hospital', inicio: '2026-12-21',
      fim: '2026-12-27', turmas: [
        { ...linha, posicao: 1, nome: 'R1 Clínica', alunos: 2, ativos: 2, respondidas: 80, taxaAcerto: 62.5, pontosPorAluno: 42.5, metaBatida: true },
        { ...linha, posicao: 2, turma: 't2', nome: 'R2 Cirurgia', alunos: 3, ativos: 0, respondidas: 0, taxaAcerto: null, pontosPorAluno: 0, metaBatida: false },
      ] });
    http.expectOne(API + '/turmas/instituicao').flush([]);
    await estabilizar(fixture);
    const texto = tela.querySelector('.placar')?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(texto).toContain('Placar da semana · 21/12 a 27/12');
    const linhas = [...tela.querySelectorAll('.placar tbody tr')]
      .map(tr => [...tr.querySelectorAll('td')].map(td => [...td.childNodes].map(n => n.textContent?.trim()).filter(Boolean).join(' ')).join(' | '));
    expect(linhas).toEqual([
      '1º | R1 Clínica Paulo | 42,5 | 2 de 2 | 80 | 62,5% | Batida',
      '2º | R2 Cirurgia Paulo | 0,0 | 0 de 3 | 0 | — | 0 de 60',
    ]);
    http.verify();
  });

  it('resume a adesão sem dividir por zero', () => {
    expect(adesaoGeral({ ...detalhe, aplicacoes: [] })).toBeNull();
    expect(entregas({ ...detalhe.aplicacoes[0], elegiveis: 0, entregas: 0, ausentes: 0, adesao: null }))
      .toBe('0 de 0 entregas · sem alunos elegíveis · 0 ausências');
  });
});
