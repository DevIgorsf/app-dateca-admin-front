import { acoesDaConta, Conta, motivoValido } from './conta';

const conta: Conta = {
  id: 1, perfil: 'STUDENT', situacao: 'ATIVA', matricula: '1', email: 'a***@d.test', vinculo: true, convite: false, revisao: 0,
};

describe('Ações da conta', () => {
  it('seguem a situação, o convite, o e-mail e o vínculo', () => {
    expect(acoesDaConta(conta)).toEqual(['RECUPERAR', 'REVOGAR', 'BLOQUEAR']);
    expect(acoesDaConta({ ...conta, convite: true })).toEqual(['CONVIDAR', 'BLOQUEAR']);
    expect(acoesDaConta({ ...conta, email: null })).toEqual(['REVOGAR', 'BLOQUEAR']);
    expect(acoesDaConta({ ...conta, situacao: 'BLOQUEADA' })).toEqual(['DESBLOQUEAR']);
    expect(acoesDaConta({ ...conta, vinculo: false })).toEqual([]);
  });

  it('exigem motivo com cinco caracteres, sem contar espaços nas pontas', () => {
    expect(motivoValido('  abcd  ')).toBeFalse();
    expect(motivoValido(' abcde ')).toBeTrue();
  });
});
