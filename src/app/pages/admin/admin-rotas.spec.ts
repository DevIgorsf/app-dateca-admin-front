import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from 'src/environments/environment';
import { routes } from 'src/app/app-routing.module';
import { SigninComponent } from 'src/app/pages/signin/signin.component';
import { MessageModule } from 'src/app/shared/message/message.module';
import { AuthInterceptor } from 'src/app/service/auth/auth.interceptor';
import { NotificationService } from 'src/app/service/notification.service';
import { entrarComo, sairDaSessao } from 'src/app/testes/sessao';

const id = '12345678-abcd-abcd-abcd-123456789abc';
const doAdmin = ['contas', 'operacao', 'segmentos', 'taxonomia', 'professor', 'professor/adicionar-professor',
  'professor/editar-professor/1', 'aluno', 'prova', 'prova/' + id,
  'materia/adicionar-materia', 'materia/editar-materia/1'];
const dosDois = ['prova/' + id + '/editar', 'importacao', 'turmas', 'questao', 'montar-prova', 'materia', 'perfil', 'notificacoes'];

describe('Rotas do painel com as guardas e o interceptor reais', () => {
  let router: Router;
  let http: HttpTestingController;
  let avisos: jasmine.SpyObj<NotificationService>;

  async function navegar(perfil: 'ADMIN' | 'PROFESSOR' | 'STUDENT' | 'GESTOR' | null, url: string) {
    if (perfil) entrarComo(perfil);
    else sairDaSessao();
    avisos = jasmine.createSpyObj('NotificationService', ['error', 'success']);
    TestBed.configureTestingModule({
      declarations: [SigninComponent],
      imports: [CommonModule, FormsModule, ReactiveFormsModule, MessageModule],
      providers: [
        provideRouter(routes), provideNoopAnimations(),
        provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
        { provide: NotificationService, useValue: avisos },
      ],
    });
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url).catch(() => undefined);
    return router.url;
  }
  const passo = () => new Promise(r => setTimeout(r));

  afterEach(() => sairDaSessao());

  for (const rota of doAdmin) {
    it('/admin/' + rota + ' abre para ADMIN e volta ao painel para PROFESSOR', async () => {
      expect(await navegar('PROFESSOR', '/admin/' + rota)).toBe('/admin/dashboard');
      TestBed.resetTestingModule();
      expect(await navegar('ADMIN', '/admin/' + rota)).toBe('/admin/' + rota);
    });
  }

  for (const rota of dosDois) {
    it('/admin/' + rota + ' abre para PROFESSOR e ADMIN', async () => {
      expect(await navegar('PROFESSOR', '/admin/' + rota)).toBe('/admin/' + rota);
      TestBed.resetTestingModule();
      expect(await navegar('ADMIN', '/admin/' + rota)).toBe('/admin/' + rota);
    });
  }

  it('o professor encontra o aviso, não a estação, e o link antigo da revisão abre o rascunho', async () => {
    expect(await navegar('PROFESSOR', '/admin/importacao/' + id + '/revisao')).toBe('/admin/importacao?rascunho=' + id);
    await passo();
    http.expectOne(environment.ApiUrl + '/importacao/meus-rascunhos').flush([]);
    expect(http.match(r => r.url.startsWith(environment.ApiUrl + '/importacao/provas'))).toEqual([]);
    TestBed.resetTestingModule();
    expect(await navegar('ADMIN', '/admin/importacao/' + id + '/revisao')).toBe('/admin/importacao?rascunho=' + id);
  });

  it('o gestor só abre a área da própria instituição e as notificações', async () => {
    for (const rota of ['dashboard', 'contas', 'questao', 'instituicoes', 'perfil']) {
      expect(await navegar('GESTOR', '/admin/' + rota)).toBe('/admin/minha-instituicao');
      TestBed.resetTestingModule();
    }
    expect(await navegar('GESTOR', '/admin/minha-instituicao')).toBe('/admin/minha-instituicao');
    TestBed.resetTestingModule();
    expect(await navegar('GESTOR', '/admin/notificacoes')).toBe('/admin/notificacoes');
    TestBed.resetTestingModule();
    expect(await navegar('PROFESSOR', '/admin/minha-instituicao')).toBe('/admin/dashboard');
  });

  it('as próprias provas abrem para o professor e para a administração, que vê o painel como o professor', async () => {
    expect(await navegar('PROFESSOR', '/admin/minhas-provas')).toBe('/admin/minhas-provas');
    TestBed.resetTestingModule();
    expect(await navegar('ADMIN', '/admin/minhas-provas')).toBe('/admin/minhas-provas');
  });

  it('aluno e visitante não entram no painel', async () => {
    expect(await navegar('STUDENT', '/admin/contas')).toBe('/');
    TestBed.resetTestingModule();
    expect(await navegar(null, '/admin/contas')).toBe('/');
    TestBed.resetTestingModule();
    expect(await navegar(null, '/admin/importacao')).toBe('/login?destino=%2Fadmin%2Fimportacao');
  });

  it('PROFESSOR não consulta contas ao tentar abrir a tela', async () => {
    await navegar('PROFESSOR', '/admin/contas');
    await passo();
    expect(http.match(r => r.url.startsWith(environment.ApiUrl + '/contas'))).toEqual([]);
  });

  it('403 avisa e mantém a sessão. 401 encerra a sessão e leva ao login', async () => {
    await navegar('ADMIN', '/admin/contas');
    await passo();
    const [lista] = http.match(r => r.url === environment.ApiUrl + '/contas');
    expect(lista.request.headers.get('Authorization')).toBe('Bearer ' + sessionStorage.getItem('token'));
    lista.flush(null, { status: 403, statusText: 'Forbidden' });
    expect(avisos.error).toHaveBeenCalledOnceWith('Seu perfil não permite esta ação.');
    expect(router.url).toBe('/admin/contas');
    expect(sessionStorage.getItem('token')).not.toBeNull();

    await router.navigateByUrl('/admin/importacao');
    await passo();
    const [rascunhos] = http.match(r => r.url === environment.ApiUrl + '/importacao/provas');
    rascunhos.flush(null, { status: 401, statusText: 'Unauthorized' });
    await passo();
    await passo();
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(router.url).toBe('/login');
  });
});
