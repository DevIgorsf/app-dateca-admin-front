import {
  agenda, destino, resumo, FILTRO_INICIAL, filtrar, podeDuplicar, podeEditar, ProvaDoProfessor, tituloDaCopia, turmasDasProvas, vazia,
  versao,
} from './provas';

export function prova(dados: Partial<ProvaDoProfessor> = {}): ProvaDoProfessor {
  return {
    id: 'p1', titulo: 'Prova', tipo: 'MONTADA', versao: 1, versaoAnteriorId: null, proximaVersaoId: null,
    situacao: 'Ativo', visibilidade: 'TURMA', turma: { id: 't1', nome: 'Clínica A' }, abertura: null,
    encerramento: null, criadaEm: '2026-12-01T10:00:00', questoes: 10, entregas: 0, emAndamento: 0, relatosAbertos: 0,
    ...dados,
  };
}

describe('Provas do professor', () => {
  const lista = [
    prova({ id: 'a', titulo: 'Cardiologia', abertura: '2026-12-10' }),
    prova({ id: 'b', titulo: 'Pediatria', tipo: 'IMPORTADA', turma: null, visibilidade: 'TODOS', situacao: 'Encerrado' }),
    prova({ id: 'c', titulo: 'Cirurgia', turma: { id: 't2', nome: 'Bloco B' }, situacao: 'Agendado', abertura: '2027-01-05' }),
    prova({ id: 'd', titulo: 'Pediatria', versao: 1, proximaVersaoId: 'e', turma: null, situacao: 'Encerrado' }),
  ];
  const ids = (f: Partial<typeof FILTRO_INICIAL>) => filtrar(lista, { ...FILTRO_INICIAL, ...f }).map(p => p.id);

  it('mostra só as versões atuais até o professor pedir as substituídas', () => {
    expect(ids({})).toEqual(['a', 'b', 'c']);
    expect(ids({ versoes: 'anteriores' })).toEqual(['d']);
    expect(ids({ versoes: 'todas' })).toEqual(['a', 'b', 'c', 'd']);
  });

  it('busca pelo título ou pela turma sem diferenciar acentos e maiúsculas', () => {
    expect(ids({ busca: 'CLINICA' })).toEqual(['a']);
    expect(ids({ busca: 'pedi' })).toEqual(['b']);
  });

  it('filtra por origem, turma, situação e período', () => {
    expect(ids({ tipo: 'IMPORTADA' })).toEqual(['b']);
    expect(ids({ turma: 't2' })).toEqual(['c']);
    expect(ids({ turma: 'sem' })).toEqual(['b']);
    expect(ids({ situacao: 'Agendado' })).toEqual(['c']);
    expect(ids({ de: '2026-12-05', ate: '2026-12-31' })).toEqual(['a']);
    // Sem abertura, vale a data de criação.
    expect(ids({ ate: '2026-12-01' })).toEqual(['b']);
  });

  it('lista as turmas em ordem de nome, sem repetir', () => {
    expect(turmasDasProvas([...lista, prova({ id: 'x' })])).toEqual([
      { id: 't2', nome: 'Bloco B' }, { id: 't1', nome: 'Clínica A' }]);
  });

  it('descreve destino e versão', () => {
    expect(destino(lista[0])).toBe('Turma Clínica A');
    expect(destino(lista[1])).toBe('Pública');
    expect(versao(lista[0])).toBe('Versão única');
    expect(versao(lista[3])).toBe('Versão 1, substituída');
    expect(versao(prova({ versao: 2 }))).toBe('Versão 2, atual');
  });

  it('a agenda separa o que está em curso, o que vem e o que pede revisão', () => {
    const a = agenda([
      ...lista,
      prova({ id: 'r', situacao: 'Rascunho' }),
      prova({ id: 'f', situacao: 'Encerrado', relatosAbertos: 2 }),
      prova({ id: 'g', situacao: 'Encerrado', relatosAbertos: 1, proximaVersaoId: 'h' }),
      prova({ id: 'i', encerramento: '2026-12-20' }),
    ]);
    expect(a.andamento.map(p => p.id)).toEqual(['i', 'a']);
    expect(a.proximas.map(p => p.id)).toEqual(['c']);
    expect(a.rascunhos.map(p => p.id)).toEqual(['r']);
    expect(a.revisar.map(p => p.id)).toEqual(['f']);
    expect(vazia(a)).toBeFalse();
    expect(vazia(agenda([lista[1]]))).toBeTrue();
  });

  it('a importada atual é editada em nova versão; a montada é duplicada', () => {
    expect(podeEditar(prova({ tipo: 'IMPORTADA' }))).toBeTrue();
    expect(podeEditar(prova({ tipo: 'IMPORTADA', proximaVersaoId: 'x' }))).toBeFalse();
    expect(podeEditar(prova({ tipo: 'IMPORTADA', situacao: 'Retirada' }))).toBeFalse();
    expect(podeEditar(prova())).toBeFalse();
    expect(podeDuplicar(prova())).toBeTrue();
    expect(podeDuplicar(prova({ tipo: 'IMPORTADA' }))).toBeFalse();
  });

  it('marca o título da cópia uma vez só, dentro do limite', () => {
    expect(tituloDaCopia('Cardiologia')).toBe('Cardiologia (cópia)');
    expect(tituloDaCopia('Cardiologia (cópia)')).toBe('Cardiologia (cópia)');
    expect(tituloDaCopia('x'.repeat(255)).length).toBe(255);
  });

  it('resume o painel só com as versões atuais', () => {
    const r = resumo([
      prova({ id: 'a', entregas: 4, emAndamento: 2 }),
      prova({ id: 'b', situacao: 'Agendado' }),
      prova({ id: 'c', situacao: 'Encerrado', entregas: 3, relatosAbertos: 1 }),
      prova({ id: 'd', proximaVersaoId: 'c', entregas: 9, relatosAbertos: 5 }),
    ]);
    expect(r).toEqual({ andamento: 1, proximas: 1, entregas: 7, relatos: 1 });
  });
});
