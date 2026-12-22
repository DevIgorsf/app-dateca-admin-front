import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { GabaritoConferidoComponent } from './gabarito-conferido.component';

const url = environment.ApiUrl + '/prova/admin/p1/gabarito-conferido';

describe('GabaritoConferidoComponent', () => {
  let fixture: ComponentFixture<GabaritoConferidoComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  function criar(editavel: boolean) {
    TestBed.configureTestingModule({ imports: [GabaritoConferidoComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(GabaritoConferidoComponent);
    fixture.componentRef.setInput('provaId', 'p1');
    fixture.componentRef.setInput('editavel', editavel);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('marca e desfaz a conferência', () => {
    criar(true);
    http.expectOne({ method: 'GET', url }).flush({ conferido: false, autor: null, em: null });
    fixture.detectChanges();
    expect(tela.textContent).toContain('Não conferido');
    (tela.querySelector('button') as HTMLButtonElement).click();
    const pedido = http.expectOne({ method: 'PUT', url });
    expect(pedido.request.body).toEqual({ conferido: true });
    pedido.flush({ conferido: true, autor: 3, em: '2026-12-21T12:00:00Z' });
    fixture.detectChanges();
    expect(tela.textContent).toContain('Conferido');
    expect(tela.textContent).toContain('ADMIN #3');
    expect(tela.querySelector('button')?.textContent?.trim()).toBe('Desfazer');
  });

  it('só mostra a situação nas versões anteriores e explica a recusa', () => {
    criar(false);
    http.expectOne(url).flush({ conferido: true, autor: 3, em: '2026-12-21T12:00:00Z' });
    fixture.detectChanges();
    expect(tela.querySelector('button')).toBeNull();
    expect(tela.textContent).toContain('Conferido');
  });

  it('avisa quando a consulta falha', () => {
    criar(true);
    http.expectOne(url).flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(tela.querySelector('[role=alert]')?.textContent).toContain('Não foi possível consultar');
  });
});
