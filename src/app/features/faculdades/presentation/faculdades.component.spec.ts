import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { FaculdadeDoCatalogo } from '../domain/faculdade';
import { FaculdadesComponent } from './faculdades.component';

const url = environment.ApiUrl + '/faculdades/catalogo';
const ufpe: FaculdadeDoCatalogo = {
  id: 1, nome: 'Universidade Federal de Pernambuco', sigla: 'UFPE', cidade: 'Recife', uf: 'PE', situacao: 'ATIVA',
  alunos: 4, criadaEm: '2026-12-01T10:00:00Z',
};
const vazia: FaculdadeDoCatalogo = {
  id: 2, nome: 'Faculdade Sem Alunos', sigla: null, cidade: 'Natal', uf: 'RN', situacao: 'ATIVA', alunos: 0,
  criadaEm: '2026-12-02T10:00:00Z',
};
const sugerida: FaculdadeDoCatalogo = {
  id: 3, nome: 'federal de pernambuco', sigla: null, cidade: null, uf: null, situacao: 'SUGERIDA', alunos: 1,
  criadaEm: '2026-12-21T09:30:00Z',
};

describe('FaculdadesComponent', () => {
  let fixture: ComponentFixture<FaculdadesComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [FaculdadesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(FaculdadesComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    await listar([sugerida, ufpe, vazia]);
  });

  afterEach(() => http.verify());

  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function listar(lista: FaculdadeDoCatalogo[]) {
    http.expectOne({ method: 'GET', url }).flush(lista);
    await estabilizar();
  }

  function botao(dentro: Element, texto: string) {
    return [...dentro.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
  }

  function digitar(campo: HTMLInputElement | HTMLSelectElement, valor: string) {
    campo.value = valor;
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
  }

  it('aprova a sugestão com o nome corrigido', async () => {
    const card = tela.querySelector('.sugestao') as HTMLElement;
    expect(card.textContent).toContain('1 aluno escolheu');
    const [nome, sigla, cidade] = [...card.querySelectorAll('input')];
    digitar(nome, '  Universidade Federal do Recôncavo ');
    digitar(sigla, 'UFRB');
    digitar(cidade, 'Cruz das Almas');
    digitar(card.querySelector('select') as HTMLSelectElement, 'BA');
    botao(card, 'Aprovar').click();
    const pedido = http.expectOne({ method: 'POST', url: `${url}/3/aprovar` });
    expect(pedido.request.body).toEqual({ nome: 'Universidade Federal do Recôncavo', sigla: 'UFRB', cidade: 'Cruz das Almas', uf: 'BA' });
    pedido.flush({ ...sugerida, situacao: 'ATIVA' });
    await listar([ufpe, vazia]);
    expect(tela.querySelector('[role=status]')?.textContent).toContain('foi aprovada e entra no placar com 1 aluno');
    expect(tela.querySelector('.sugestoes')?.textContent).toContain('Nenhuma sugestão esperando.');
  });

  it('junta a sugestão a uma faculdade do catálogo ou recusa', async () => {
    const card = tela.querySelector('.sugestao') as HTMLElement;
    digitar(card.querySelector('select.juntar') as HTMLSelectElement, '1');
    botao(card, 'Juntar').click();
    const juntar = http.expectOne({ method: 'POST', url: `${url}/3/juntar` });
    expect(juntar.request.body).toEqual({ destino: 1 });
    juntar.flush({ ...ufpe, alunos: 5 });
    await listar([sugerida, { ...ufpe, alunos: 5 }, vazia]);
    expect(tela.querySelector('[role=status]')?.textContent).toContain('foi juntada a Universidade Federal de Pernambuco');

    botao(tela.querySelector('.sugestao') as HTMLElement, 'Recusar').click();
    http.expectOne({ method: 'DELETE', url: `${url}/3` }).flush(null, { status: 204, statusText: 'No Content' });
    await listar([ufpe, vazia]);
    expect(tela.querySelector('[role=status]')?.textContent).toContain('Sugestão federal de pernambuco recusada');
  });

  it('cadastra, filtra e só exclui faculdade sem alunos', async () => {
    const linhas = () => [...tela.querySelectorAll('tbody tr')];
    expect(linhas().length).toBe(2);
    expect(botao(linhas()[0], 'Excluir').disabled).toBeTrue();
    expect(botao(linhas()[1], 'Excluir').disabled).toBeFalse();

    digitar(tela.querySelector('.filtro') as HTMLInputElement, 'recife');
    await estabilizar();
    expect(linhas().length).toBe(1);
    expect(linhas()[0].textContent).toContain('Recife/PE');

    const form = tela.querySelector('section[aria-labelledby=titulo-nova] form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    await estabilizar();
    expect(tela.querySelector('[role=alert]')?.textContent).toContain('Informe o nome da faculdade');
    digitar(form.querySelector('input[name=nome]') as HTMLInputElement, 'Faculdade Nova');
    await estabilizar();
    form.dispatchEvent(new Event('submit'));
    const criar = http.expectOne({ method: 'POST', url });
    expect(criar.request.body).toEqual({ nome: 'Faculdade Nova', sigla: null, cidade: null, uf: null });
    criar.flush({ ...vazia, id: 9, nome: 'Faculdade Nova' }, { status: 201, statusText: 'Created' });
    await listar([ufpe, vazia]);
    expect(tela.querySelector('[role=status]')?.textContent).toContain('Faculdade Nova entrou no catálogo.');
  });

  it('mostra o motivo do conflito', async () => {
    const form = tela.querySelector('section[aria-labelledby=titulo-nova] form') as HTMLFormElement;
    digitar(form.querySelector('input[name=nome]') as HTMLInputElement, 'universidade federal de pernambuco');
    await estabilizar();
    form.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url }).flush(
      { message: 'Já existe a faculdade Universidade Federal de Pernambuco. Junte as duas em vez de repetir o nome.' },
      { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(tela.querySelector('[role=alert]')?.textContent).toContain('Já existe a faculdade');
  });
});
