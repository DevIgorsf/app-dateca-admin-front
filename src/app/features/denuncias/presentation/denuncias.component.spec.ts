import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from 'src/environments/environment';
import { DenunciasComponent } from './denuncias.component';

const url = environment.ApiUrl + '/prova/admin';
const desafio = {
  id: 'p1', titulo: 'Desafio de cardio', autor: 'Ana', desafio: true, status: 'Ativo', questoes: 10, participantes: 3,
  retirada: false, retiradaMotivo: null, retiradaEm: null, pendentes: 1,
  denuncias: [{ aluno: 'Bruno', motivo: 'Propaganda ou spam', detalhe: 'Link de curso', criadaEm: '2026-12-20T10:00:00', situacao: 'PENDENTE' }],
};

describe('DenunciasComponent', () => {
  let fixture: ComponentFixture<DenunciasComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [DenunciasComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(DenunciasComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    await listar([desafio]);
  });

  afterEach(() => http.verify());

  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function listar(provas: object[]) {
    http.expectOne({ method: 'GET', url: url + '/denuncias' }).flush({ provas });
    await estabilizar();
  }
  const botao = (texto: string) =>
    [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;

  it('mostra a denúncia pendente com o motivo e o detalhe', () => {
    expect(tela.textContent).toContain('Desafio público · por Ana');
    expect(tela.textContent).toContain('1 pendente');
    expect(tela.textContent).toContain('Propaganda ou spam');
    expect(tela.textContent).toContain('Link de curso');
  });

  it('retira só com um motivo para o autor', async () => {
    botao('Retirar prova').click();
    await estabilizar();
    expect(botao('Retirar').disabled).toBeTrue();
    const motivo = tela.querySelector('textarea')!;
    motivo.value = 'Propaganda de curso pago';
    motivo.dispatchEvent(new Event('input'));
    await estabilizar();
    botao('Retirar').click();
    const pedido = http.expectOne({ method: 'POST', url: url + '/p1/retirar' });
    expect(pedido.request.body).toEqual({ motivo: 'Propaganda de curso pago' });
    pedido.flush(null);
    await listar([{ ...desafio, retirada: true, retiradaMotivo: 'Propaganda de curso pago', retiradaEm: '2026-12-21T09:00:00', pendentes: 0 }]);
    expect(tela.querySelector('[role=status]')!.textContent).toContain('foi retirada');
    expect(botao('Devolver a prova')).toBeTruthy();
  });

  it('arquiva as denúncias e mantém a prova', async () => {
    botao('Arquivar denúncias').click();
    http.expectOne({ method: 'POST', url: url + '/p1/denuncias/arquivar' }).flush(null);
    await listar([{ ...desafio, pendentes: 0 }]);
    expect(tela.textContent).toContain('Sem pendências');
    expect(botao('Arquivar denúncias')).toBeUndefined();
  });
});
