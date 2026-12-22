import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { AcessoDaContaComponent } from '../../planos/presentation/acesso-da-conta.component';
import { ContasComponent } from './contas.component';

/** A seção de plano tem os próprios testes. */
@Component({ selector: 'app-acesso-da-conta', template: '' })
class AcessoDaContaFalso {
  readonly conta = input.required<number>();
}

const url = environment.ApiUrl + '/contas';
const conta = {
  id: 7, perfil: 'PROFESSOR', situacao: 'ATIVA', matricula: '2026', email: 'p***@d.test',
  vinculo: true, convite: false, revisao: 3,
};
const ficha = (mudancas = {}) => ({ conta: { ...conta, ...mudancas }, restricao: null, historico: [] });

describe('ContasComponent', () => {
  let fixture: ComponentFixture<ContasComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ContasComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).overrideComponent(ContasComponent, {
      remove: { imports: [AcessoDaContaComponent] }, add: { imports: [AcessoDaContaFalso] },
    });
    fixture = TestBed.createComponent(ContasComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    lista().flush([conta]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const lista = () => http.expectOne(r => r.method === 'GET' && r.url === url);
  const botao = (texto: string) =>
    [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
  const acoes = () => [...tela.querySelectorAll('section fieldset.acoes button')].map(b => b.textContent?.trim());

  function abrir(mudancas = {}) {
    (tela.querySelector('.linha') as HTMLButtonElement).click();
    http.expectOne(url + '/7').flush(ficha(mudancas));
    fixture.detectChanges();
  }
  async function pedir(acao: string, motivo: string) {
    botao(acao).click();
    fixture.detectChanges();
    await fixture.whenStable();
    const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
    campo.value = motivo;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }
  const enviar = () => tela.querySelector('dialog form')!.dispatchEvent(new Event('submit'));

  it('mantém os filtros da busca ao trocar de página', async () => {
    await fixture.whenStable();
    const campo = tela.querySelector('input[type=search]') as HTMLInputElement;
    campo.value = ' 2026 ';
    campo.dispatchEvent(new Event('input'));
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));
    const primeira = lista();
    expect(primeira.request.params.get('busca')).toBe('2026');
    primeira.flush(Array.from({ length: 21 }, (_, i) => ({ ...conta, id: i + 1 })));
    fixture.detectChanges();
    expect(tela.querySelectorAll('.linha').length).toBe(20);

    campo.value = 'outra';
    campo.dispatchEvent(new Event('input'));
    botao('Próxima').click();
    const segunda = lista();
    expect(segunda.request.params.get('busca')).toBe('2026');
    expect(segunda.request.params.get('pagina')).toBe('1');
    segunda.flush([]);
  });

  it('oferece somente as ações que cabem na situação da conta', () => {
    abrir();
    expect(acoes()).toEqual(['Enviar recuperação de senha', 'Revogar sessões', 'Bloquear acesso']);
    abrir({ convite: true, situacao: 'PENDENTE' });
    expect(acoes()).toEqual(['Reenviar convite', 'Bloquear acesso']);
    abrir({ email: null });
    expect(acoes()).toEqual(['Revogar sessões', 'Bloquear acesso']);
    abrir({ situacao: 'BLOQUEADA' });
    expect(acoes()).toEqual(['Desbloquear acesso']);
    abrir({ vinculo: false });
    expect(acoes()).toEqual([]);
  });

  it('envia a revisão exibida uma única vez e recarrega a lista', async () => {
    abrir();
    await pedir('Bloquear acesso', '  acesso suspeito ');
    enviar();
    enviar();
    const pedido = http.expectOne({ method: 'POST', url: url + '/7' });
    expect(pedido.request.body).toEqual({ acao: 'BLOQUEAR', motivo: 'acesso suspeito', confirmar: true, revisao: 3 });
    pedido.flush(ficha({ situacao: 'BLOQUEADA', revisao: 4 }));
    lista().flush([{ ...conta, situacao: 'BLOQUEADA' }]);
    fixture.detectChanges();
    expect(tela.querySelector('dialog')!.open).toBeFalse();
    expect(acoes()).toEqual(['Desbloquear acesso']);
    expect(tela.querySelector('[role=status]')!.textContent).toContain('Ação registrada na conta #7.');
  });

  it('não envia motivo com menos de cinco caracteres', async () => {
    abrir();
    await pedir('Revogar sessões', '  abc  ');
    enviar();
    http.expectNone({ method: 'POST', url: url + '/7' });
    expect(tela.querySelector('dialog')!.open).toBeTrue();
  });

  it('no conflito, mostra o motivo, não repete a ação e usa a nova revisão depois de atualizar', async () => {
    abrir();
    await pedir('Bloquear acesso', 'acesso suspeito');
    enviar();
    http.expectOne({ method: 'POST', url: url + '/7' })
      .flush('A conta mudou. Atualize a ficha.', { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(tela.querySelector('dialog [role=alert]')!.textContent).toContain('A conta mudou. Atualize a ficha.');
    http.expectNone({ method: 'POST', url: url + '/7' });

    botao('Cancelar').click();
    botao('Atualizar ficha').click();
    http.expectOne({ method: 'GET', url: url + '/7' }).flush(ficha({ revisao: 9 }));
    fixture.detectChanges();
    await pedir('Bloquear acesso', 'acesso suspeito');
    enviar();
    const novo = http.expectOne({ method: 'POST', url: url + '/7' });
    expect(novo.request.body.revisao).toBe(9);
    novo.flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(tela.querySelector('dialog [role=alert]')!.textContent).toContain('Não foi possível concluir.');
  });
});
