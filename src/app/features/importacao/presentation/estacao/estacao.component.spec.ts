import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { environment } from 'src/environments/environment';
import { entrarComo, sairDaSessao } from 'src/app/testes/sessao';
import { EstacaoComponent } from './estacao.component';
import { EdicaoRascunho } from '../../application/edicao-rascunho';

const api = environment.ApiUrl + '/importacao/provas';
const edicao = environment.ApiUrl + '/prova/admin/p1/edicao';
const rascunho = () => ({
  importJobId: 'j1', title: 'Redes', institution: null, year: 2026, edition: null, subjectArea: null,
  segmentoId: null as number | null,
  questions: [{
    id: 'q1', number: 1, statement: 'Enunciado', annulled: false, correctAlternativeLabel: 'A',
    sourcePageNumber: null, needsReview: false, images: [] as { id: string; contentType: string }[],
    alternatives: [{ id: 'a', label: 'A', text: 'um' }, { id: 'b', label: 'B', text: 'dois' }],
  }],
});
const medicina = { id: 1, nome: 'Medicina', situacao: 'ATIVO' };
const direito = { id: 2, nome: 'Direito', situacao: 'RASCUNHO' };
const resumo = { id: 'j1', title: 'Redes', pdf: false, count: 1 };

describe('EstacaoComponent', () => {
  let fixture: ComponentFixture<EstacaoComponent>;
  let estacao: EstacaoComponent;
  let http: HttpTestingController;
  let navegar: jasmine.Spy;

  afterEach(() => {
    fixture.destroy();
    // Ao sair da tela, a estação envia o que mediu. Os testes da medição conferem esse envio.
    http.match(r => r.url.endsWith('/medicao')).forEach(r => r.flush(null));
    http.verify();
    sairDaSessao();
    sessionStorage.removeItem('dateca-pos-j1');
  });

  /** Deixa correr as promessas entre uma resposta e a próxima requisição. */
  const passo = () => new Promise(r => setTimeout(r));
  const mostrar = async () => { await passo(); fixture.detectChanges(); };
  const servico = () => fixture.debugElement.injector.get(EdicaoRascunho);

  async function criar(prova?: string, consulta = {}) {
    entrarComo('ADMIN');
    TestBed.configureTestingModule({
      imports: [EstacaoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), {
        provide: ActivatedRoute, useValue: { snapshot: {
          paramMap: convertToParamMap(prova ? { id: prova } : {}), queryParamMap: convertToParamMap(consulta),
        } },
      }],
    });
    http = TestBed.inject(HttpTestingController);
    navegar = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(EstacaoComponent);
    estacao = fixture.componentInstance;
  }
  async function continuar(segmentos = [medicina, direito], segmentoId: number | null = 1) {
    await criar(undefined, { rascunho: 'j1' });
    http.expectOne(api).flush([resumo]);
    await passo();
    http.expectOne(api + '/j1/rascunho').flush({ ...rascunho(), segmentoId });
    await passo();
    http.expectOne(environment.ApiUrl + '/segmentos').flush(segmentos);
    await mostrar();
  }
  async function editarProva() {
    await criar('p1');
    http.expectOne(edicao).flush({ draft: rascunho(), pdf: false, versao: 2, publicada: rascunho() });
    await mostrar();
  }

  it('retoma o rascunho indicado e salva a edição com as imagens vinculadas', async () => {
    await continuar();
    expect(estacao.draft?.title).toBe('Redes');
    estacao.q.images.push({ id: 'i1', contentType: 'image/png', alternativeLabel: 'B' });
    estacao.q.statement = 'Novo';
    estacao.changed();
    expect(estacao.status()).toBe('Alterações pendentes');
    const salvo = estacao.save();
    expect(estacao.status()).toBe('Salvando…');
    const pedido = http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' });
    const [q] = pedido.request.body.questions;
    expect(q.statement).toBe('Novo');
    expect(q.imageIds).toEqual(['i1']);
    expect(q.alternatives.map((a: { imageIds: string[] }) => a.imageIds)).toEqual([[], ['i1']]);
    pedido.flush(rascunho());
    expect(await salvo).toBeTrue();
    expect(estacao.status()).toBe('Salvo');
  });

  it('desfaz e refaz pelo atalho fora dos campos e salva o resultado', async () => {
    await continuar();
    expect(estacao.podeDesfazer()).toBeFalse();
    estacao.q.statement = 'Novo';
    estacao.q.correctAlternativeLabel = 'B';
    estacao.changed();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    expect(estacao.q.statement).toBe('Enunciado');
    expect(estacao.q.correctAlternativeLabel).toBe('A');
    expect(estacao.q.id).toBe('q1');
    expect(estacao.podeRefazer()).toBeTrue();
    expect(estacao.message()).toContain('Alteração desfeita.');
    estacao.refazer();
    expect(estacao.q.statement).toBe('Novo');
    const salvo = estacao.save();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' });
    expect(pedido.request.body.questions[0]).toEqual(jasmine.objectContaining({ id: 'q1', statement: 'Novo' }));
    pedido.flush(rascunho());
    expect(await salvo).toBeTrue();
  });

  it('salva sozinho após a pausa e reenvia o que mudou durante o salvamento', async () => {
    await continuar();
    jasmine.clock().install();
    try {
      estacao.q.statement = 'Primeira';
      estacao.changed();
      jasmine.clock().tick(999);
      http.expectNone({ method: 'PUT', url: api + '/j1/rascunho' });
      jasmine.clock().tick(1);
    } finally { jasmine.clock().uninstall(); }
    const primeiro = http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' });
    estacao.q.statement = 'Segunda';
    estacao.changed();
    const salvo = estacao.save();
    http.expectNone({ method: 'PUT', url: api + '/j1/rascunho' });
    primeiro.flush(rascunho());
    await passo();
    const segundo = http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' });
    expect(segundo.request.body.questions[0].statement).toBe('Segunda');
    segundo.flush(rascunho());
    expect(await salvo).toBeTrue();
  });

  it('preserva a edição quando o salvamento falha e confirma antes de sair', async () => {
    await continuar();
    estacao.q.statement = 'Não perder';
    estacao.changed();
    const salvo = estacao.save();
    http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' }).error(new ProgressEvent('error'));
    expect(await salvo).toBeFalse();
    expect(estacao.status()).toBe('Falha ao salvar. Tente novamente.');
    expect(estacao.q.statement).toBe('Não perder');
    const confirmar = spyOn(window, 'confirm').and.returnValue(false);
    const saida = estacao.leave();
    http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' }).error(new ProgressEvent('error'));
    expect(await saida).toBeFalse();
    expect(confirmar).toHaveBeenCalledTimes(1);
  });

  it('não envia rascunho sem título', async () => {
    await continuar();
    estacao.draft!.title = ' ';
    estacao.changed();
    expect(await estacao.save()).toBeFalse();
    expect(estacao.status()).toBe('Preencha o título e os números para salvar');
  });

  it('cadastra com título e arquivo e informa a falta de permissão', async () => {
    await criar();
    http.expectOne(api).flush([]);
    await passo();
    estacao.title = ' Nova ';
    estacao.file = new File(['%PDF'], 'nova.pdf', { type: 'application/pdf' });
    void estacao.open();
    const pedido = http.expectOne(api + '/rascunhos');
    expect((pedido.request.body as FormData).get('title')).toBe('Nova');
    expect((pedido.request.body as FormData).get('file')).toBeTruthy();
    pedido.flush(null, { status: 403, statusText: 'Forbidden' });
    await passo();
    expect(estacao.message()).toBe('Verifique sua sessão e a permissão de acesso à prova.');
    expect(estacao.draft).toBeUndefined();
    expect(estacao.busy()).toBeFalse();
  });

  it('abre e corrige o rascunho de um professor sem oferecer a publicação', async () => {
    await criar(undefined, { rascunho: 'j1' });
    http.expectOne(api).flush([]);
    await passo();
    http.expectOne(api + '/j1/rascunho').flush(rascunho());
    await passo();
    // Fora da própria lista, só a API sabe se há PDF.
    http.expectOne(api + '/j1/original').flush(new Blob(), { status: 404, statusText: 'Not Found' });
    await mostrar();
    const tela: HTMLElement = fixture.nativeElement;
    expect(estacao.draft?.title).toBe('Redes');
    expect(tela.textContent).toContain('Rascunho de um professor');
    estacao.tab = 2;
    fixture.changeDetectorRef.markForCheck();
    await mostrar();
    expect([...tela.querySelectorAll('button')].some(b => b.textContent?.trim() === 'Publicar prova')).toBeFalse();
    await estacao.close();
    expect(navegar).toHaveBeenCalledOnceWith(['/admin/prova'], { queryParams: { aba: 'professores' } });
  });

  it('ADMIN publica para os alunos e segue para a prova', async () => {
    await continuar();
    estacao.students = true;
    const fim = estacao.close(true);
    await passo();
    const pedido = http.expectOne(api + '/j1/publicar');
    expect(pedido.request.body).toEqual({ paraAlunos: true });
    pedido.flush({ examId: 'e1', provaId: 'p9' });
    await fim;
    expect(navegar).toHaveBeenCalledOnceWith(['/admin/prova', 'p9'], { queryParams: {} });
    const medicao = http.expectOne({ method: 'PUT', url: api + '/j1/medicao' });
    expect(medicao.request.body).toEqual(jasmine.objectContaining({ questoes: 1, aprovadas: 1, comPdf: false }));
    medicao.flush(null);
  });

  it('mede o trabalho da sessão e envia ao sair, sem repetir o que já foi enviado', async () => {
    await continuar();
    const agora = Date.now();
    servico().medicao.tocar(agora - 90_000);
    servico().medicao.tocar(agora - 30_000);
    servico().medicao.aplicouGabarito(new Map([[1, 'A']]));
    estacao.q.correctAlternativeLabel = 'B';
    estacao.q.statement = 'Observe a figura abaixo.';
    estacao.changed();
    estacao.desfazer();
    estacao.refazer();
    servico().enviarMedicao();
    const medicao = http.expectOne({ method: 'PUT', url: api + '/j1/medicao' });
    expect(medicao.request.body).toEqual(jasmine.objectContaining({
      correcoes: 2, questoes: 1, figurasPerdidas: 1, divergencias: 1, aprovadas: null, comPdf: false,
    }));
    expect(medicao.request.body.segundos).toBeGreaterThanOrEqual(60);
    medicao.flush(null);
    servico().enviarMedicao();
    http.expectNone(api + '/j1/medicao');
  });

  it('mostra a medição por tipo de PDF quando a administração abre o quadro', async () => {
    await criar();
    http.expectOne(api).flush([resumo]);
    await mostrar();
    const quadro = fixture.nativeElement.querySelector('details.medicao') as HTMLDetailsElement;
    expect(quadro).toBeTruthy();
    estacao.abrirMedicao(true);
    http.expectOne(environment.ApiUrl + '/importacao/medicao').flush([
      { tipo: 'DIGITALIZADO', importacoes: 2, publicadas: 1, aprovadas: 40, minutosPorQuestao: 1.5,
        correcoesPorQuestao: 2.3, figurasPerdidas: 3, divergencias: 1, paginasOcr: 37 },
      { tipo: 'TEXTUAL', importacoes: 0, publicadas: 0, aprovadas: 0, minutosPorQuestao: null,
        correcoesPorQuestao: null, figurasPerdidas: 0, divergencias: 0, paginasOcr: 0 },
    ]);
    await mostrar();
    const linhas = [...quadro.querySelectorAll('tbody tr')].map(tr =>
      [...tr.children].map(celula => celula.textContent?.trim()).join(' '));
    expect(linhas[0]).toBe('PDF digitalizado (OCR) 2 1 40 1.5 2.3 3 1 37');
    expect(linhas[1]).toContain('—');
    estacao.abrirMedicao(true);
    http.expectNone(environment.ApiUrl + '/importacao/medicao');
  });

  it('ADMIN só publica depois de escolher entre os segmentos', async () => {
    await continuar([medicina, direito, { id: 3, nome: 'Antigo', situacao: 'INATIVO' }], null);
    const tela: HTMLElement = fixture.nativeElement;
    const botao = (texto: string) => [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto)!;
    const publicar = () => botao('Publicar prova');
    botao('Revisar prova').click();
    await mostrar();
    expect(tela.textContent).toContain('Escolha o segmento em Dados da prova.');
    expect(publicar().disabled).toBeTrue();

    botao('Dados da prova').click();
    await mostrar();
    const campo = tela.querySelector('select')!;
    expect([...campo.options].map(o => o.textContent)).toEqual(['Escolha o segmento', 'Medicina', 'Direito (rascunho)']);
    campo.selectedIndex = 2;
    campo.dispatchEvent(new Event('change'));
    const salvo = estacao.save();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' });
    expect(pedido.request.body.segmentoId).toBe(2);
    pedido.flush(rascunho());
    await salvo;
    botao('Revisar prova').click();
    await mostrar();
    expect(publicar().disabled).toBeFalse();
    expect(tela.querySelector('dialog.publish')!.textContent).toContain('Direito');
  });

  it('ADMIN já recebe o único segmento disponível', async () => {
    await continuar([medicina], null);
    expect(estacao.draft?.segmentoId).toBe(1);
    const salvo = estacao.save();
    http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' }).flush(rascunho());
    expect(await salvo).toBeTrue();
  });

  it('mantém o rascunho quando a API recusa a publicação', async () => {
    await continuar();
    const fim = estacao.close(true);
    await passo();
    http.expectOne(api + '/j1/publicar').flush({ message: 'Rascunho de outro autor.' }, { status: 403, statusText: 'Forbidden' });
    await fim;
    expect(estacao.message()).toBe('Rascunho de outro autor.');
    expect(estacao.draft?.importJobId).toBe('j1');
  });

  it('edita a prova publicada, mostra o conflito e aplica a nova versão', async () => {
    await editarProva();
    expect(estacao.versao).toBe(2);
    expect(estacao.comparacao?.semMudancas).toBeTrue();
    estacao.q.correctAlternativeLabel = 'B';
    estacao.changed();
    expect(estacao.comparacao?.gabaritos).toBe(1);
    const salvo = estacao.save();
    http.expectOne({ method: 'PUT', url: edicao })
      .flush({ message: 'Já existe versão mais nova.' }, { status: 409, statusText: 'Conflict' });
    expect(await salvo).toBeFalse();
    expect(estacao.message()).toBe('Já existe versão mais nova.');

    const fim = estacao.close(true);
    http.expectOne(r => r.url === edicao && !r.params.has('aplicar')).flush(rascunho());
    await passo();
    const publicar = http.expectOne(r => r.method === 'PUT' && r.params.get('aplicar') === 'true');
    expect(publicar.request.url).toBe(edicao);
    publicar.flush({ provaId: 'p2' });
    await fim;
    expect(navegar).toHaveBeenCalledOnceWith(['/admin/prova', 'p2']);
  });

  it('anexa e carrega figuras pelo endereço do rascunho ou da prova', async () => {
    const png = new Blob(['x'], { type: 'image/png' });
    const com = rascunho();
    com.questions[0].images = [{ id: 'i1', contentType: 'image/png' }];
    await editarProva();
    const fim = estacao.attach(png, 'B');
    http.expectOne({ method: 'PUT', url: edicao }).flush(rascunho());
    await passo();
    const pedido = http.expectOne(edicao + '/questoes/q1/imagens');
    expect((pedido.request.body as FormData).get('alternativeLabel')).toBe('B');
    pedido.flush(com);
    await fim;
    http.expectOne(edicao + '/imagens/i1').flush(png);
    await passo();
    expect(estacao.q.images.map(i => i.id)).toEqual(['i1']);
    expect(estacao.images()['i1']).toMatch(/^blob:/);
  });

  it('copia do banco e substitui a questão inicial vazia', async () => {
    await criar(undefined, { rascunho: 'j1' });
    http.expectOne(api).flush([resumo]);
    await passo();
    http.expectOne(api + '/j1/rascunho').flush({ ...rascunho(), questions: [] });
    await passo();
    http.expectOne(environment.ApiUrl + '/segmentos').flush([medicina, direito]);
    const modal = document.createElement('dialog');
    const fim = estacao.reutilizar({ id: 'b1', titulo: null, provaId: null, numero: 4, enunciado: 'x' }, modal);
    const vazia = rascunho().questions[0];
    http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' })
      .flush({ ...rascunho(), questions: [{ ...vazia, id: 'q0' }] });
    await passo();
    const copia = http.expectOne(environment.ApiUrl + '/questao/editorial/b1/reutilizar/j1');
    copia.flush({ ...rascunho(), questions: [{ ...vazia, id: 'q0' }, { ...vazia, id: 'q2', number: 2 }] });
    await passo();
    const salvar = http.expectOne({ method: 'PUT', url: api + '/j1/rascunho' });
    expect(salvar.request.body.questions.map((q: { id: string; number: number }) => [q.id, q.number])).toEqual([['q2', 1]]);
    salvar.flush({ ...rascunho(), questions: [{ ...vazia, id: 'q2' }] });
    await fim;
    expect(estacao.message()).toContain('Questão adicionada.');
  });

  it('não salva depois de sair da tela', async () => {
    await continuar();
    jasmine.clock().install();
    try {
      estacao.changed();
      fixture.destroy();
      jasmine.clock().tick(2000);
    } finally { jasmine.clock().uninstall(); }
    http.expectNone({ method: 'PUT', url: api + '/j1/rascunho' });
  });
});
