import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { SegmentosComponent } from './segmentos.component';

const url = environment.ApiUrl + '/segmentos';
const medicina = {
  id: 1, nome: 'Medicina', descricao: 'Residência', ordem: 1, situacao: 'ATIVO', revisao: 3, provas: 1, questoes: 75,
};
const direito = { ...medicina, id: 2, nome: 'Direito', descricao: '', ordem: 2, situacao: 'RASCUNHO', revisao: 0, provas: 0, questoes: 0 };

describe('SegmentosComponent', () => {
  let fixture: ComponentFixture<SegmentosComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [SegmentosComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(SegmentosComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    await listar([medicina, direito]);
  });

  afterEach(() => http.verify());

  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function listar(segmentos: object[]) {
    http.expectOne({ method: 'GET', url }).flush(segmentos);
    await estabilizar();
  }
  async function historico(id: number) {
    http.expectOne(`${url}/${id}/historico`).flush([]);
    await estabilizar();
  }
  const botao = (texto: string) =>
    [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
  const campo = (nome: string) => tela.querySelector(`[name=${nome}]`) as HTMLInputElement;
  async function abrir(id: number) {
    (tela.querySelectorAll('.linha')[id - 1] as HTMLButtonElement).click();
    await historico(id);
  }
  async function preencher(nome: string, valor: string) {
    campo(nome).value = valor;
    campo(nome).dispatchEvent(new Event(nome === 'situacao' ? 'change' : 'input'));
    await estabilizar();
  }
  const enviar = () => tela.querySelector('form')!.dispatchEvent(new Event('submit'));

  it('cria o segmento como rascunho, no fim da ordem, e o deixa selecionado', async () => {
    expect(tela.textContent).toContain('1 prova · 75 questões');
    expect(botao('Criar rascunho').disabled).toBeTrue();
    expect(campo('situacao')).toBeNull();
    await preencher('nome', 'Enfermagem');
    enviar();
    enviar();
    const pedido = http.expectOne({ method: 'POST', url });
    expect(pedido.request.body).toEqual({ nome: 'Enfermagem', descricao: '', ordem: 3 });
    const novo = { ...direito, id: 3, nome: 'Enfermagem', ordem: 3 };
    pedido.flush(novo);
    await listar([medicina, direito, novo]);
    await historico(3);
    expect(tela.querySelector('[role=status]')!.textContent).toContain('Segmento criado como rascunho');
    expect(campo('nome').value).toBe('Enfermagem');
  });

  it('ativa o rascunho com a revisão exibida', async () => {
    await abrir(2);
    await preencher('situacao', 'ATIVO');
    enviar();
    const pedido = http.expectOne({ method: 'PUT', url: url + '/2' });
    expect(pedido.request.body).toEqual({ nome: 'Direito', descricao: '', ordem: 2, situacao: 'ATIVO', revisao: 0 });
    pedido.flush({ ...direito, situacao: 'ATIVO', revisao: 1 });
    await listar([medicina, { ...direito, situacao: 'ATIVO', revisao: 1 }]);
    await historico(2);
    expect([...campo('situacao').querySelectorAll('option')].map(o => o.textContent)).toEqual(['Ativo', 'Inativo']);
  });

  it('no conflito, explica o motivo e mantém o que foi digitado', async () => {
    await abrir(2);
    await preencher('nome', 'medicina');
    enviar();
    http.expectOne({ method: 'PUT', url: url + '/2' })
      .flush({ message: 'Já existe um segmento com esse nome.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(tela.querySelector('[role=alert]')!.textContent).toContain('Já existe um segmento com esse nome.');
    expect(campo('nome').value).toBe('medicina');
  });

  it('só oferece excluir quando não há conteúdo, e pede confirmação', async () => {
    await abrir(1);
    expect(botao('Excluir')).toBeUndefined();
    await abrir(2);
    botao('Excluir').click();
    http.expectNone({ method: 'DELETE', url: url + '/2' });
    botao('Excluir segmento').click();
    http.expectOne({ method: 'DELETE', url: url + '/2' }).flush(null);
    await listar([medicina]);
    expect(tela.querySelectorAll('.linha').length).toBe(1);
    expect(tela.querySelector('[role=status]')!.textContent).toContain('Segmento excluído.');
  });
});
