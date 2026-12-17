import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { UserService } from './user.service';

describe('UserService', () => {
  let service: UserService;
  let http: HttpTestingController;

  function token(seconds: number) {
    const payload = { role: 'PROFESSOR', exp: Math.floor(Date.now() / 1000) + seconds };
    return 'header.' + btoa(JSON.stringify(payload)) + '.signature';
  }

  beforeEach(() => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('refreshToken');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.logout();
    http.verify();
  });

  it('compartilha uma renovação entre chamadas simultâneas e revoga o novo token ao sair', async () => {
    service.salvaToken(token(90), 'primeiro');
    const requests = [service.accessToken(), service.accessToken()];
    const refresh = http.expectOne(environment.ApiUrl + '/login/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'primeiro' });
    const renewed = token(1800);
    refresh.flush({ token: renewed, refreshToken: 'segundo' });
    expect(await Promise.all(requests)).toEqual([renewed, renewed]);
    service.logout();
    const logout = http.expectOne(environment.ApiUrl + '/login/logout');
    expect(logout.request.body).toEqual({ refreshToken: 'segundo' });
    logout.flush(null);
    expect(service.estaLogado()).toBeFalse();
  });

  it('rejeita um JWT vencido', () => {
    expect(() => service.salvaToken(token(-1))).toThrow();
    expect(service.estaLogado()).toBeFalse();
  });
});
