import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from 'src/environments/environment';
import { NotificationService } from 'src/app/service/notification.service';
import { AuthInterceptor } from './auth.interceptor';
import { UserService } from './user.service';

// Contrato comum: este arquivo é idêntico no painel e no aplicativo do aluno. Altere os dois juntos (ADR 0005).
describe('AuthInterceptor', () => {
  const api = environment.ApiUrl;
  let cliente: HttpClient;
  let http: HttpTestingController;
  let user: jasmine.SpyObj<UserService>;
  let router: jasmine.SpyObj<Router>;
  let avisos: jasmine.SpyObj<NotificationService>;

  beforeEach(() => {
    user = jasmine.createSpyObj('UserService', { accessToken: Promise.resolve('segredo'), logout: undefined });
    router = jasmine.createSpyObj('Router', { navigate: Promise.resolve(true) });
    avisos = jasmine.createSpyObj('NotificationService', ['error']);
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting(),
      { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
      { provide: UserService, useValue: user }, { provide: Router, useValue: router },
      { provide: NotificationService, useValue: avisos },
    ] });
    cliente = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  async function pedir(url: string) {
    let falha = 0;
    cliente.get(url).subscribe({ error: e => falha = e.status });
    await new Promise(r => setTimeout(r));
    return { req: http.expectOne(url), falha: () => falha };
  }

  it('envia o token só para a API e nunca no login', async () => {
    const { req } = await pedir(api + '/turmas');
    expect(req.request.headers.get('Authorization')).toBe('Bearer segredo');
    req.flush({});
    for (const url of ['https://externo.test/x', api + '.externo.test/x', api + '/login', api + '/login/refresh']) {
      const outro = await pedir(url);
      expect(outro.req.request.headers.has('Authorization')).withContext(url).toBeFalse();
      outro.req.flush({});
    }
  });

  it('401 encerra a sessão', async () => {
    const { req, falha } = await pedir(api + '/turmas');
    req.flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(user.logout).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
    expect(falha()).toBe(401);
  });

  it('403 e queda de rede avisam uma vez, mantêm a sessão e repassam o erro à tela', async () => {
    const negado = await pedir(api + '/turmas');
    negado.req.flush(null, { status: 403, statusText: 'Forbidden' });
    expect(avisos.error).toHaveBeenCalledOnceWith('Seu perfil não permite esta ação.');
    expect(negado.falha()).toBe(403);
    const queda = await pedir(api + '/turmas');
    queda.req.error(new ProgressEvent('error'));
    expect(avisos.error).toHaveBeenCalledTimes(2);
    expect(user.logout).not.toHaveBeenCalled();
  });

  it('conflito e validação ficam por conta da tela', async () => {
    for (const status of [400, 404, 409]) {
      const { req, falha } = await pedir(api + '/turmas');
      req.flush(null, { status, statusText: 'x' });
      expect(falha()).toBe(status);
    }
    expect(avisos.error).not.toHaveBeenCalled();
  });
});
