import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { environment } from 'src/environments/environment';
import { UserService } from './user.service';

// Contrato comum: este arquivo é idêntico no painel e no aplicativo do aluno. Altere os dois juntos (ADR 0005).
describe('UserService', () => {
  const api = environment.ApiUrl;
  const queda = new ProgressEvent('error');
  let service: UserService;
  let http: HttpTestingController;
  let router: jasmine.SpyObj<Router>;
  let renovar: Subject<void>;

  function token(seconds: number) {
    const payload = { role: 'PROFESSOR', exp: Math.floor(Date.now() / 1000) + seconds };
    return 'header.' + btoa(JSON.stringify(payload)) + '.signature';
  }
  const passo = () => new Promise(r => setTimeout(r));

  beforeEach(() => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('refreshToken');
    renovar = new Subject<void>();
    router = jasmine.createSpyObj('Router', { navigate: Promise.resolve(true) });
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: router },
      { provide: MatSnackBar, useValue: { open: () => ({ onAction: () => renovar }) } },
    ] });
    service = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.logout();
    http.match(api + '/login/logout');
    http.verify();
  });

  it('compartilha uma renovação entre chamadas simultâneas e revoga o novo token ao sair', async () => {
    service.salvaToken(token(90), 'primeiro');
    const requests = [service.accessToken(), service.accessToken()];
    const refresh = http.expectOne(api + '/login/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'primeiro' });
    const renewed = token(1800);
    refresh.flush({ token: renewed, refreshToken: 'segundo' });
    expect(await Promise.all(requests)).toEqual([renewed, renewed]);
    service.logout();
    const logout = http.expectOne(api + '/login/logout');
    expect(logout.request.body).toEqual({ refreshToken: 'segundo' });
    logout.flush(null);
    expect(service.estaLogado()).toBeFalse();
  });

  it('rejeita um JWT vencido', () => {
    expect(() => service.salvaToken(token(-1))).toThrow();
    expect(service.estaLogado()).toBeFalse();
  });

  it('não renova enquanto faltam mais de 2 minutos', async () => {
    const atual = token(600);
    service.salvaToken(atual, 'r1');
    expect(await service.accessToken()).toBe(atual);
    http.expectNone(api + '/login/refresh');
  });

  it('mantém a sessão quando a renovação cai por rede ou servidor e tenta de novo depois', async () => {
    const atual = token(90);
    service.salvaToken(atual, 'r1');
    let pedido = service.accessToken();
    http.expectOne(api + '/login/refresh').error(queda);
    expect(await pedido).toBe(atual);
    pedido = service.accessToken();
    http.expectOne(api + '/login/refresh').flush(null, { status: 503, statusText: 'Unavailable' });
    expect(await pedido).toBe(atual);
    expect(router.navigate).not.toHaveBeenCalled();
    pedido = service.accessToken();
    const novo = token(1800);
    http.expectOne(api + '/login/refresh').flush({ token: novo, refreshToken: 'r2' });
    expect(await pedido).toBe(novo);
  });

  it('encerra a sessão quando a API recusa a renovação', async () => {
    service.salvaToken(token(90), 'r1');
    const pedido = service.accessToken();
    http.expectOne(api + '/login/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    await expectAsync(pedido).toBeRejected();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(sessionStorage.getItem('refreshToken')).toBeNull();
  });

  it('o botão Renovar não encerra a sessão quando a rede cai, só quando a API recusa', async () => {
    service.salvaToken(token(90), 'r1');
    await passo();
    renovar.next();
    http.expectOne(api + '/login/refresh').error(queda);
    await passo();
    expect(sessionStorage.getItem('token')).not.toBeNull();
    expect(router.navigate).not.toHaveBeenCalled();
    renovar.next();
    http.expectOne(api + '/login/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    await passo();
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
  });
});
