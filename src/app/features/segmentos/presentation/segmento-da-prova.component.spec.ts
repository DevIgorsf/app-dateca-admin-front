import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { SegmentoDaProvaComponent } from './segmento-da-prova.component';

const api = environment.ApiUrl;
const segmento = (id: number, nome: string, situacao = 'ATIVO') =>
  ({ id, nome, descricao: '', ordem: id, situacao, revisao: 0, provas: 0, questoes: 0 });
const lista = [segmento(1, 'Medicina'), segmento(2, 'Direito', 'RASCUNHO'), segmento(3, 'Antigo', 'INATIVO')];

describe('SegmentoDaProvaComponent', () => {
  let fixture: ComponentFixture<SegmentoDaProvaComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  const estavel = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  const botao = (texto: string) => [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto)!;

  async function criar(editavel = true) {
    TestBed.configureTestingModule({
      imports: [SegmentoDaProvaComponent], providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(SegmentoDaProvaComponent);
    fixture.componentRef.setInput('provaId', 'p1');
    fixture.componentRef.setInput('segmentoId', 1);
    fixture.componentRef.setInput('questoes', 75);
    fixture.componentRef.setInput('editavel', editavel);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(api + '/segmentos').flush(lista);
    await estavel();
  }

  afterEach(() => http.verify());

  it('mostra quantas questões mudam e só oferece destinos disponíveis', async () => {
    await criar();
    botao('Mudar').click();
    await estavel();
    expect(tela.querySelector('dialog')!.open).toBeTrue();
    expect(tela.textContent).toContain('75 questões saem de Medicina.');
    expect([...tela.querySelectorAll('option')].map(o => o.textContent)).toEqual(['Escolha o segmento', 'Direito (rascunho)']);
    expect(botao('Mudar segmento').disabled).toBeTrue();

    const campo = tela.querySelector('select')!;
    campo.selectedIndex = 1;
    campo.dispatchEvent(new Event('change'));
    await estavel();
    botao('Mudar segmento').click();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/prova/admin/p1/segmento' });
    expect(pedido.request.body).toEqual({ segmentoId: 2 });
    pedido.flush(null, { status: 409, statusText: 'Conflict' });
    await estavel();
    expect(tela.querySelector('dialog')!.open).toBeTrue();
    expect(tela.querySelector('dialog [role=alert]')?.textContent).toContain('Não foi possível mudar o segmento');

    botao('Mudar segmento').click();
    http.expectOne({ method: 'PUT', url: api + '/prova/admin/p1/segmento' }).flush(null);
    http.expectOne(api + '/segmentos').flush(lista);
    await estavel();
    expect(tela.querySelector('dialog')!.open).toBeFalse();
    expect(tela.querySelector('span')!.textContent).toBe('Direito');
  });

  it('só informa o segmento em uma versão anterior', async () => {
    await criar(false);
    expect(tela.querySelector('span')!.textContent).toBe('Medicina');
    expect(botao('Mudar')).toBeUndefined();
  });
});
