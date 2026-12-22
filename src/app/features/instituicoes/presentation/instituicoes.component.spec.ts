import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { cnpjValido, Contrato, contratoValido, Ficha, formatarCnpj, Instituicao, novoPedido } from '../domain/instituicao';
import { Pessoas } from '../domain/pessoas';
import { InstituicoesComponent } from './instituicoes.component';

const api = environment.ApiUrl + '/instituicoes';
const vigente: Contrato = {
  id: 7, situacao: 'VIGENTE', inicio: '2026-12-01', fim: '2027-11-30', vagasProfessor: 5, vagasAluno: 120,
  segmentos: [{ id: 1, nome: 'Medicina' }], observacao: 'Proposta 12', encerradoEm: null, encerradoPor: null, motivoEncerramento: null,
};
const hospital: Instituicao = {
  id: 3, nome: 'Hospital Escola', documento: '11222333000181', situacao: 'ATIVA', criadaEm: '2026-12-01T12:00:00Z', vigente, proximo: null,
};
const pessoas: Pessoas = {
  instituicao: 3, nome: 'Hospital Escola', situacao: 'ATIVA', professores: { total: 5, ocupadas: 1 }, alunos: { total: 120, ocupadas: 0 },
  contratoAte: '2027-11-30', membros: [{ id: 4, papel: 'GESTOR', nome: 'Gestora', email: 'gestora@hospital.org', entrouEm: '2026-12-02T12:00:00Z' }],
  convites: [{ id: 8, papel: 'PROFESSOR', email: 'prof@hospital.org', estado: 'PENDENTE', criadoEm: '2026-12-20T12:00:00Z', expiraEm: '2026-12-27T12:00:00Z' }],
};
const ficha: Ficha = {
  instituicao: hospital,
  contratos: [vigente, { ...vigente, id: 6, situacao: 'ENCERRADO', inicio: '2025-01-01', fim: '2025-12-31', encerradoEm: '2025-06-01T12:00:00Z',
    encerradoPor: 1, motivoEncerramento: 'Rescisão' }],
  historico: [{ autor: 1, acao: 'CONTRATAR', anterior: '', posterior: '01/12/2026 a 30/11/2027', data: '2026-12-01T12:00:00Z' }],
};

describe('InstituicoesComponent', () => {
  let fixture: ComponentFixture<InstituicoesComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  function listar(lista: Instituicao[] = [hospital]) {
    http.expectOne({ method: 'GET', url: api }).flush(lista);
    http.expectOne(environment.ApiUrl + '/segmentos').flush([{ id: 1, nome: 'Medicina', situacao: 'ATIVO' }, { id: 2, nome: 'Direito', situacao: 'RASCUNHO' }]);
  }
  const botao = (texto: string) => [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
  const campo = (nome: string) => tela.querySelector(`[name=${nome}]`) as HTMLInputElement;
  async function digitar(nome: string, valor: string) {
    const c = campo(nome);
    c.value = valor;
    c.dispatchEvent(new Event('input'));
    await estabilizar();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [InstituicoesComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(InstituicoesComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    listar();
    await estabilizar();
  });

  afterEach(() => http.verify());

  async function abrirHospital() {
    (tela.querySelector('.linha') as HTMLButtonElement).click();
    http.expectOne(api + '/3').flush(ficha);
    await estabilizar();
    http.expectOne(api + '/3/pessoas').flush(pessoas);
    await estabilizar();
  }

  it('lista com o contrato vigente e abre a ficha com contratos e histórico', async () => {
    expect(tela.querySelector('.linha')?.textContent).toContain('5 vagas de professor · 120 vagas de aluno até 30/11/2027');
    await abrirHospital();
    expect(campo('documento').value).toBe('11.222.333/0001-81');
    expect(tela.textContent).toContain('Proposta 12');
    expect(tela.textContent).toContain('Motivo: Rescisão');
    expect(tela.textContent).toContain('Novo contrato · ');
    expect(tela.querySelectorAll('article .acoes').length).toBe(1);
    expect(tela.textContent).toContain('Professores 1 de 5 ocupadas');
    expect(tela.textContent).toContain('prof@hospital.org');
    expect(tela.textContent).toContain('Gestora');
  });

  it('cadastra uma instituição e confere o CNPJ antes de enviar', async () => {
    botao('Nova instituição').click();
    await digitar('novoNome', 'Faculdade Nova');
    await digitar('novoDocumento', '11.222.333/0001-82');
    expect(botao('Cadastrar').disabled).toBeTrue();
    await digitar('novoDocumento', '');
    botao('Cadastrar').click();
    const pedido = http.expectOne({ method: 'POST', url: api });
    expect(pedido.request.body).toEqual({ nome: 'Faculdade Nova', documento: '' });
    pedido.flush({ ...ficha, instituicao: { ...hospital, id: 9, nome: 'Faculdade Nova', vigente: null }, contratos: [] });
    listar();
    await estabilizar();
    http.expectOne(api + '/9/pessoas').flush({ ...pessoas, instituicao: 9, professores: null, alunos: null, membros: [], convites: [] });
    await estabilizar();
    expect(tela.textContent).toContain('Agora cadastre o contrato.');
    expect(tela.textContent).toContain('Nenhum contrato ainda.');
  });

  it('altera as vagas do contrato vigente sem mudar o primeiro dia', async () => {
    await abrirHospital();
    botao('Alterar').click();
    await estabilizar();
    expect(campo('inicio').disabled).toBeTrue();
    await digitar('vagasAluno', '150');
    botao('Salvar contrato').click();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/3/contratos/7' });
    expect(pedido.request.body).toEqual({ inicio: '2026-12-01', fim: '2027-11-30', vagasProfessor: 5, vagasAluno: 150, segmentos: [1], observacao: 'Proposta 12' });
    pedido.flush({ message: 'O período coincide com o contrato de 01/01/2027 a 31/12/2027.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(tela.querySelector('dialog[open] [role=alert]')?.textContent).toContain('O período coincide');
  });

  it('encerra só com motivo', async () => {
    await abrirHospital();
    botao('Encerrar').click();
    await estabilizar();
    const dialogo = tela.querySelector('dialog[open]')!;
    const confirmar = [...dialogo.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Encerrar') as HTMLButtonElement;
    expect(confirmar.disabled).toBeTrue();
    await digitar('motivo', 'Rescisão a pedido');
    confirmar.click();
    const pedido = http.expectOne({ method: 'POST', url: api + '/3/contratos/7/encerrar' });
    expect(pedido.request.body).toEqual({ motivo: 'Rescisão a pedido' });
    pedido.flush({ ...ficha, instituicao: { ...hospital, vigente: null }, contratos: [{ ...vigente, situacao: 'ENCERRADO' }] });
    listar([{ ...hospital, vigente: null }]);
    await estabilizar();
    http.expectOne(api + '/3/pessoas').flush({ ...pessoas, professores: null, alunos: null });
    await estabilizar();
    expect(tela.textContent).toContain('As vagas deixam de valer agora.');
    expect(tela.querySelector('.linha')?.textContent).toContain('Sem contrato vigente');
  });
});

describe('regras das instituições', () => {
  it('confere CNPJ e contrato como a API', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBeTrue();
    expect(cnpjValido('11222333000182')).toBeFalse();
    expect(cnpjValido('00000000000000')).toBeFalse();
    expect(cnpjValido('')).toBeTrue();
    expect(formatarCnpj('11222333000181')).toBe('11.222.333/0001-81');
    const p = novoPedido(new Date('2026-12-22T15:00:00Z'),[{ id: 1, nome: 'Medicina', situacao: 'ATIVO' }, { id: 2, nome: 'Direito', situacao: 'RASCUNHO' }]);
    expect(p).toEqual(jasmine.objectContaining({ inicio: '2026-12-22', fim: '2027-12-21', segmentos: [1] }));
    expect(contratoValido(p)).toBeTrue();
    expect(contratoValido({ ...p, vagasAluno: 0, vagasProfessor: 0 })).toBeFalse();
    expect(contratoValido({ ...p, fim: '2026-12-21' })).toBeFalse();
    expect(contratoValido({ ...p, segmentos: [] })).toBeFalse();
  });
});
