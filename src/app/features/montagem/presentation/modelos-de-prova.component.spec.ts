import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import type { ModeloDeProva } from '../domain/montagem';
import { MontagensCliente } from '../infrastructure/montagens.cliente';
import { ModelosDeProvaComponent, Sorteado } from './modelos-de-prova.component';

const MODELO: ModeloDeProva = {
  id: 'm1', nome: 'Clínica básica', total: 6,
  linhas: [{ materia: 'Clínica', assunto: '', dificuldade: 'Fácil', quantidade: 5 },
    { materia: 'Clínica', assunto: 'Arritmias', dificuldade: '', quantidade: 1 }],
};

describe('ModelosDeProvaComponent', () => {
  let cliente: jasmine.SpyObj<MontagensCliente>;

  async function abrir(modelos: ModeloDeProva[] = [MODELO]) {
    cliente = jasmine.createSpyObj<MontagensCliente>('MontagensCliente',
      ['modelos', 'criarModelo', 'salvarModelo', 'excluirModelo', 'sortear', 'assuntos']);
    cliente.modelos.and.returnValue(of(modelos));
    cliente.assuntos.and.returnValue(of(['Arritmias', 'Sopros']));
    TestBed.configureTestingModule({ providers: [{ provide: MontagensCliente, useValue: cliente }] });
    const fixture = TestBed.createComponent(ModelosDeProvaComponent);
    fixture.componentRef.setInput('materias', ['Clínica', 'Cirurgia']);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, componente: fixture.componentInstance, tela: fixture.nativeElement as HTMLElement };
  }

  it('sorteia pelo modelo, entrega as questões e explica o que o banco não completou', async () => {
    const { fixture, componente, tela } = await abrir();
    const recebidos: Sorteado[] = [];
    componente.sorteado.subscribe(s => recebidos.push(s));
    componente.escolhido.set('m1');
    fixture.detectChanges();
    expect([...tela.querySelectorAll('.resumo li')].map(li => li.textContent)).toEqual(
      ['5 × Clínica · Fácil', '1 × Clínica · Arritmias']);
    const questao = { id: 'q1', origem: 'PROVA' as const, numero: 1, provaId: 'p', tituloProva: 'B', enunciado: 'E', materia: 'Clínica' };
    cliente.sortear.and.returnValue(of({ questoes: [questao], faltas: [
      { linha: 1, pedido: MODELO.linhas[0], encontradas: 0, disponiveis: 0 }] }));
    await componente.sortear();
    fixture.detectChanges();
    expect(cliente.sortear).toHaveBeenCalledWith('m1');
    expect(recebidos).toEqual([{ modelo: 'Clínica básica', questoes: [questao], faltas: jasmine.any(Array) }]);
    expect(tela.querySelector('.faltas')?.textContent).toContain('nenhuma questão do seu banco atende a esse filtro');
  });

  it('cria um modelo com as linhas e não deixa salvar linhas repetidas', async () => {
    const { fixture, componente, tela } = await abrir([]);
    componente.novo();
    componente.nome.set('Revisão');
    componente.alterar(0, { materia: 'Clínica', quantidade: 3 });
    componente.adicionar();
    componente.alterar(1, { materia: 'Clínica', quantidade: 2 });
    fixture.detectChanges();
    expect(tela.textContent).toContain('Junte as quantidades numa linha só.');
    expect(tela.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBeTrue();

    componente.alterar(1, { dificuldade: 'Difícil' });
    const salvo: ModeloDeProva = { id: 'novo', nome: 'Revisão', total: 5, linhas: componente.linhas() };
    cliente.criarModelo.and.returnValue(of(salvo));
    await componente.salvar();
    expect(cliente.criarModelo).toHaveBeenCalledWith('Revisão', [
      { materia: 'Clínica', assunto: '', dificuldade: '', quantidade: 3 },
      { materia: 'Clínica', assunto: '', dificuldade: 'Difícil', quantidade: 2 }]);
    expect(componente.editando()).toBeNull();
    expect(componente.escolhido()).toBe('novo');
    expect(componente.modelos().map(m => m.id)).toEqual(['novo']);
  });

  it('sugere os assuntos da disciplina e mostra a recusa do servidor', async () => {
    const { componente } = await abrir();
    await componente.carregarAssuntos('Clínica');
    await componente.carregarAssuntos('Clínica');
    expect(cliente.assuntos).toHaveBeenCalledTimes(1);
    expect(componente.assuntos()['Clínica']).toEqual(['Arritmias', 'Sopros']);

    componente.editar(MODELO);
    cliente.salvarModelo.and.returnValue(throwError(() => ({ error: { message: 'Modelo não encontrado.' } })));
    await componente.salvar();
    expect(componente.erro()).toBe('Modelo não encontrado.');
    expect(componente.editando()).toBe('m1');
  });
});
