import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from 'src/environments/environment';
import { ConviteAberto } from '../domain/pessoas';
import { ConvitePublicoComponent } from './convite-publico.component';

const API = environment.ApiUrl + '/convites';
const convite: ConviteAberto = {
  instituicao: 'Hospital Escola', papel: 'PROFESSOR', email: 'paula@hospital.org', estado: 'PENDENTE', expiraEm: '2026-12-27T12:00:00Z',
};

describe('ConvitePublicoComponent', () => {
  let fixture: ComponentFixture<ConvitePublicoComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;
  const endereco = location.pathname + location.search;

  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function digitar(nome: string, valor: string) {
    const campo = tela.querySelector(`[name=${nome}]`) as HTMLInputElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await estabilizar();
  }
  const botao = () => tela.querySelector('form button') as HTMLButtonElement;

  function abrir(hash: string) {
    history.replaceState(null, '', endereco + hash);
    TestBed.configureTestingModule({
      imports: [ConvitePublicoComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(ConvitePublicoComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
  }

  afterEach(() => {
    http.verify();
    history.replaceState(null, '', endereco);
  });

  it('tira o token do endereço, mostra o convite e cria a conta de professor', async () => {
    abrir('#token=abc_123');
    expect(location.hash).toBe('');
    const pedido = http.expectOne({ method: 'POST', url: API + '/abrir' });
    expect(pedido.request.body).toEqual({ token: 'abc_123' });
    pedido.flush(convite);
    await estabilizar();
    expect(tela.querySelector('h1')?.textContent).toContain('Convite de Hospital Escola');
    expect(tela.textContent).toContain('paula@hospital.org');

    await digitar('nome', 'Paula Souza');
    await digitar('telefone', '11999990000');
    await digitar('matricula', '12a');
    await digitar('senha', 'senha-bem-comprida');
    await digitar('confirmacao', 'senha-bem-comprida');
    expect(botao().disabled).toBeTrue();
    await digitar('matricula', '2027001');
    botao().click();
    const cadastro = http.expectOne({ method: 'POST', url: API + '/cadastro' });
    expect(cadastro.request.body).toEqual({ token: 'abc_123', nome: 'Paula Souza', senha: 'senha-bem-comprida',
      telefone: '11999990000', matricula: 2027001 });
    cadastro.flush({ ...convite, estado: 'ACEITO' });
    await estabilizar();
    expect(tela.querySelector('h1')?.textContent).toContain('Conta criada');
    expect(tela.textContent).toContain('Entre com sua matrícula');
  });

  it('gestor cria o acesso só com nome e senha e vê o erro da API', async () => {
    abrir('#token=xyz');
    http.expectOne(API + '/abrir').flush({ ...convite, papel: 'GESTOR' });
    await estabilizar();
    expect(tela.querySelector('[name=matricula]')).toBeNull();
    expect(tela.textContent).toContain('O login será o e-mail paula@hospital.org.');
    await digitar('nome', 'Paula');
    await digitar('senha', 'senha-bem-comprida');
    await digitar('confirmacao', 'senha-bem-comprida');
    botao().click();
    const cadastro = http.expectOne(API + '/cadastro');
    expect(cadastro.request.body).toEqual({ token: 'xyz', nome: 'Paula', senha: 'senha-bem-comprida', telefone: undefined, matricula: undefined });
    cadastro.flush({ message: 'Já existe uma conta com esse e-mail. Entre com ela para aceitar o convite.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(tela.querySelector('[role=status]')?.textContent).toContain('Já existe uma conta com esse e-mail.');
  });

  it('convite vencido não oferece o cadastro', async () => {
    abrir('#token=velho');
    http.expectOne(API + '/abrir').flush({ ...convite, estado: 'VENCIDO' });
    await estabilizar();
    expect(tela.querySelector('h1')?.textContent).toContain('Convite vencido');
    expect(tela.querySelector('form')).toBeNull();
  });

  it('sem token, pede o link completo', async () => {
    abrir('');
    await estabilizar();
    expect(tela.textContent).toContain('Abra o link completo recebido por e-mail.');
  });
});
