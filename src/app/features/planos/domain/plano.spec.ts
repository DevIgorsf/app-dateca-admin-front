import { descreverConsumo, descreverVaga, edicaoValida, explicar, liberaveis, Plano, RecursoDaConta, ultimoDia } from './plano';

const recurso = (mudancas: Partial<RecursoDaConta> = {}): RecursoDaConta => ({
  recurso: 'SIMULADO', rotulo: 'Simulados criados', janela: 'MES', modo: 'LIMITADO', limite: 10, consumo: 3,
  desde: null, renovaEm: null, origem: { plano: 1, nome: 'Gratuito', tipo: 'GRATUITO', concessao: null, fim: null },
  excedido: false, modoGratuito: 'LIMITADO', limiteGratuito: 10, excedidoNoGratuito: false, ...mudancas,
});

describe('plano', () => {
  it('explica a origem do acesso', () => {
    expect(explicar(recurso())).toBe('Pelo plano gratuito do público.');
    const piloto = recurso({ modo: 'LIVRE', limite: null, consumo: 12, modoGratuito: 'LIMITADO', limiteGratuito: 10, excedidoNoGratuito: true,
      origem: { plano: 5, nome: 'Piloto', tipo: 'MANUAL', concessao: 9, fim: '2027-01-21T03:00:00Z' } });
    expect(explicar(piloto)).toBe('Pela liberação do plano Piloto até 20/01/2027. No gratuito seria até 10 por mês, e o uso atual já passaria do limite.');
    expect(explicar(recurso({ origem: { plano: 3, nome: 'Transição', tipo: 'LEGADO', concessao: 2, fim: null }, modoGratuito: 'BLOQUEADO' })))
      .toContain('No gratuito seria bloqueado.');
  });

  it('explica o acesso pela vaga da instituição', () => {
    const vaga = recurso({ modo: 'LIVRE', limite: null, origem: { plano: 0, nome: 'Hospital Escola', tipo: 'INSTITUICAO', concessao: null,
      fim: '2027-03-01T03:00:00Z', instituicao: 3 } });
    expect(explicar(vaga)).toBe('Pela vaga na instituição Hospital Escola, até 28/02/2027. No gratuito seria até 10 por mês.');
    expect(descreverVaga({ id: 3, nome: 'Hospital Escola', vigente: true, fim: '2027-03-01T03:00:00Z' }))
      .toBe('Vaga em Hospital Escola: sem limite até 28/02/2027, nos segmentos do contrato.');
    expect(descreverVaga({ id: 3, nome: 'Hospital Escola', vigente: false, fim: null })).toContain('sem contrato vigente');
  });

  it('descreve uso e prazo', () => {
    expect(descreverConsumo(recurso())).toBe('3 de 10');
    expect(descreverConsumo(recurso({ modo: 'LIVRE' }))).toBe('3, sem limite');
    expect(descreverConsumo(recurso({ modo: 'BLOQUEADO' }))).toBe('3 de 0');
    expect(ultimoDia(null)).toBe('sem prazo');
  });

  it('valida a edição e lista só os planos liberáveis do público', () => {
    const b = { recurso: 'QUIZ', rotulo: 'Quiz', janela: 'DIA' as const, modo: 'LIMITADO' as const, limite: 0 };
    expect(edicaoValida({ nome: 'X', descricao: '', ativo: true, piloto: false, grupo: false, beneficios: [b], segmentos: [] })).toBeFalse();
    expect(edicaoValida({ nome: 'X', descricao: '', ativo: true, piloto: false, grupo: false, beneficios: [{ ...b, limite: 5 }], segmentos: [] })).toBeTrue();
    expect(edicaoValida({ nome: ' ', descricao: '', ativo: true, piloto: false, grupo: false, beneficios: [], segmentos: [] })).toBeFalse();
    const plano = (id: number, mudancas: Partial<Plano>): Plano => ({ id, publico: 'ALUNO', nome: 'P', descricao: '', gratuito: false,
      ativo: true, piloto: false, grupo: false, revisao: 0, beneficios: [], segmentos: [], contas: 0, ...mudancas });
    expect(liberaveis([plano(1, { gratuito: true }), plano(2, {}), plano(3, { ativo: false }), plano(4, { publico: 'PROFESSOR' })], 'ALUNO')
      .map(p => p.id)).toEqual([2]);
  });
});
