import type { QuestaoRevisao as Questao } from './conferencia';

export function localizar(questoes: Questao[], selecionadas: Set<Questao>, busca: string, troca: string, exata: boolean) {
  const campos: { numero: string; nome: string; antes: string; depois: string; aplicar: () => void }[] = [];
  if (!busca) return campos;
  const regex = new RegExp(busca.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), exata ? 'gu' : 'giu');
  function incluir(numero: string, nome: string, antes: string, definir: (valor: string) => void) {
    const depois = antes.replace(regex, () => troca);
    if (antes !== depois) campos.push({ numero, nome, antes, depois, aplicar: () => definir(depois) });
  }
  const grupos = new Set<string>();
  for (const q of questoes) {
    if (selecionadas.size && !selecionadas.has(q)) continue;
    const numero = String(q.number);
    incluir(numero, 'Enunciado', q.statement, v => q.statement = v);
    for (const a of q.alternatives) incluir(numero, 'Alternativa ' + a.label, a.text, v => a.text = v);
    const base = q.sharedText;
    if (base && !grupos.has(base.groupId)) {
      grupos.add(base.groupId);
      const grupo = questoes.filter(item => item.sharedText?.groupId === base.groupId);
      if (selecionadas.size && grupo.some(item => !selecionadas.has(item))) continue;
      incluir(grupo.map(item => item.number).join(', '), 'Texto-base', base.text,
        v => grupo.forEach(item => item.sharedText = { ...base, text: v }));
    }
  }
  return campos;
}

export function ordenar(lista: Questao[], de: number, para: number) {
  if (de < 0 || de >= lista.length || para < 0 || para >= lista.length || de === para) return;
  lista.splice(para, 0, lista.splice(de, 1)[0]);
}
