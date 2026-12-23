import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from 'src/environments/environment';
import { AvisoDoPainel, haQuantoTempo, rotaInterna } from '../domain/aviso';
import { NotificacoesComponent } from './notificacoes.component';
import { SinoDeAvisosComponent } from './sino-de-avisos.component';

const API = `${environment.ApiUrl}/notificacoes`;

const AVISOS: AvisoDoPainel[] = [
  { id: 2, tipo: 'ALUNO_ENTROU_NA_TURMA', titulo: 'Aluno novo na turma', mensagem: 'Ana entrou na turma A pelo convite.',
    link: '/admin/turmas', criadaEm: new Date().toISOString(), lida: false },
  { id: 1, tipo: 'RESPOSTAS_NA_APLICACAO', titulo: 'Respostas na prova da turma', mensagem: 'Simulado recebeu respostas hoje.',
    link: 'https://fora.example/x', criadaEm: new Date().toISOString(), lida: true },
];

describe('SinoDeAvisosComponent', () => {
  let fixture: ComponentFixture<SinoDeAvisosComponent>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SinoDeAvisosComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(SinoDeAvisosComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra a contagem, abre a lista e marca a lida ao abrir o aviso', () => {
    http.expectOne(`${API}/nao-lidas/contagem`).flush({ naoLidas: 1 });
    fixture.detectChanges();
    const sino = el().querySelector<HTMLButtonElement>('.sino')!;
    expect(sino.getAttribute('aria-label')).toBe('Notificações, 1 nova');
    expect(el().querySelector('.contador')?.textContent?.trim()).toBe('1');

    sino.click();
    http.expectOne(r => r.url === API && r.params.get('limite') === '10').flush(AVISOS);
    fixture.detectChanges();
    const itens = el().querySelectorAll<HTMLButtonElement>('.item');
    expect(itens.length).toBe(2);
    expect(itens[0].classList).toContain('item--nova');

    itens[0].click();
    http.expectOne({ method: 'POST', url: `${API}/2/lida` }).flush(null);
    fixture.detectChanges();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/turmas');
    expect(el().querySelector('.contador')).toBeNull();
    expect(el().querySelector('.painel')).toBeNull();
  });

  it('link de fora do painel não é seguido e marcar todas zera a contagem', () => {
    http.expectOne(`${API}/nao-lidas/contagem`).flush({ naoLidas: 3 });
    el().querySelector<HTMLButtonElement>('.sino')!.click();
    http.expectOne(r => r.url === API).flush(AVISOS);
    fixture.detectChanges();
    el().querySelectorAll<HTMLButtonElement>('.item')[1].click();
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    el().querySelector<HTMLButtonElement>('.sino')!.click();
    http.expectOne(r => r.url === API).flush(AVISOS);
    fixture.detectChanges();
    el().querySelector<HTMLButtonElement>('.link')!.click();
    http.expectOne({ method: 'POST', url: `${API}/lidas` }).flush(null);
    fixture.detectChanges();
    expect(el().querySelector('.sino')!.getAttribute('aria-label')).toBe('Notificações, nenhuma nova');
  });

  it('funções do domínio', () => {
    expect(rotaInterna('/admin/denuncias')).toBe('/admin/denuncias');
    expect(rotaInterna('/client/duelo')).toBeNull();
    expect(rotaInterna(null)).toBeNull();
    const agora = new Date('2026-12-22T12:00:00Z');
    expect(haQuantoTempo('2026-12-22T11:55:00Z', agora)).toBe('há 5 min');
    expect(haQuantoTempo('2026-12-20T12:00:00Z', agora)).toBe('há 2 dias');
    http.expectOne(`${API}/nao-lidas/contagem`).flush({ naoLidas: 0 });
  });
});

describe('NotificacoesComponent', () => {
  let fixture: ComponentFixture<NotificacoesComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NotificacoesComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(NotificacoesComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('lista as 50 mais recentes e deixa desligar só as opcionais', () => {
    http.expectOne(r => r.url === API && r.params.get('limite') === '50').flush(AVISOS);
    http.expectOne(`${API}/preferencias`).flush([
      { categoria: 'DENUNCIA_DE_PROVA', rotulo: 'Denúncia de prova', ligada: true, opcional: false, celular: false },
      { categoria: 'FACULDADE_SUGERIDA', rotulo: 'Faculdade sugerida por aluno', ligada: true, opcional: true, celular: false },
    ]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.list-group-item').length).toBe(2);
    const chaves = el.querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect(chaves[0].disabled).toBeTrue();
    expect(el.textContent).toContain('sempre');

    chaves[1].dispatchEvent(new Event('change'));
    const pedido = http.expectOne({ method: 'PUT', url: `${API}/preferencias/FACULDADE_SUGERIDA` });
    expect(pedido.request.body).toEqual({ ligada: false });
    pedido.flush([
      { categoria: 'DENUNCIA_DE_PROVA', rotulo: 'Denúncia de prova', ligada: true, opcional: false, celular: false },
      { categoria: 'FACULDADE_SUGERIDA', rotulo: 'Faculdade sugerida por aluno', ligada: false, opcional: true, celular: false },
    ]);
    fixture.detectChanges();
    expect(el.querySelectorAll<HTMLInputElement>('input[type=checkbox]')[1].checked).toBeFalse();
  });
});
