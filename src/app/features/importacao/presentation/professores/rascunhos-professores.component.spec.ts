import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from 'src/environments/environment';
import { ImportacaoEncerradaComponent } from './importacao-encerrada.component';
import { RascunhosProfessoresComponent } from './rascunhos-professores.component';

const api = environment.ApiUrl + '/importacao';
const pronto = { id: 'j1', titulo: 'Cardiologia', pdf: true, questoes: 2, autor: '900', papel: 'PROFESSOR', impedimento: null, criadoEm: '2026-12-01T10:00:00' };

describe('Rascunhos de professores', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  let fixture: ComponentFixture<RascunhosProfessoresComponent>;
  const tela = () => fixture.nativeElement as HTMLElement;
  const botao = (texto: string) => [...tela().querySelectorAll('button')].find(b => b.textContent?.trim() === texto)!;
  async function mostrar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function abrir(rascunho = pronto as object) {
    fixture = TestBed.createComponent(RascunhosProfessoresComponent);
    http.expectOne(api + '/professores').flush([rascunho]);
    await mostrar();
    botao('Decidir destino').click();
    await mostrar();
  }
  async function escolher(posicao: number) {
    tela().querySelectorAll<HTMLInputElement>('input[type=radio]')[posicao].click();
    await mostrar();
  }

  it('só leva ao banco oficial com a autorização e segue para a revisão', async () => {
    await abrir();
    const navegar = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    expect(botao('Confirmar').disabled).toBeFalse();
    await escolher(1);
    expect(botao('Confirmar').disabled).toBeTrue();
    tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await mostrar();
    botao('Confirmar').click();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/professores/j1' });
    expect(pedido.request.body).toEqual({ destino: 'OFICIAL', autorizado: true, observacao: '' });
    pedido.flush(null);
    http.expectOne(api + '/professores').flush([]);
    expect(navegar).toHaveBeenCalledOnceWith(['/admin/importacao'], { queryParams: { rascunho: 'j1' } });
  });

  it('não devolve um rascunho incompleto, mas permite descartar', async () => {
    await abrir({ ...pronto, impedimento: 'Revise a questão 2' });
    expect(tela().textContent).toContain('Falta corrigir: Revise a questão 2');
    expect(botao('Confirmar').disabled).toBeTrue();
    await escolher(2);
    expect(botao('Confirmar').disabled).toBeFalse();
    botao('Confirmar').click();
    http.expectOne({ method: 'PUT', url: api + '/professores/j1' })
      .flush({ message: 'O destino deste rascunho já foi decidido. Atualize a lista.' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(api + '/professores').flush([]);
    await mostrar();
    expect(tela().querySelector('dialog [role=alert]')?.textContent).toContain('já foi decidido');
  });

  it('identifica o rascunho de aluno e não oferece a devolução', async () => {
    await abrir({ ...pronto, papel: 'STUDENT' });
    expect(tela().textContent).toContain('Aluno 900');
    expect(tela().textContent).toContain('Só é possível devolver a uma conta de professor.');
    expect(botao('Confirmar').disabled).toBeTrue();
  });

  it('mostra ao professor a situação e a observação', async () => {
    const aviso = TestBed.createComponent(ImportacaoEncerradaComponent);
    http.expectOne(api + '/meus-rascunhos').flush([{ id: 'j1', titulo: 'Cardiologia', questoes: 1, situacao: 'DEVOLVIDO',
      observacao: 'Corrigi o gabarito', data: '2026-12-01T10:00:00' }]);
    aviso.detectChanges();
    const texto = aviso.nativeElement.textContent;
    expect(texto).toContain('Devolvido');
    expect(texto).toContain('Corrigi o gabarito');
    expect(texto).toContain('As questões estão no seu banco');
  });
});
