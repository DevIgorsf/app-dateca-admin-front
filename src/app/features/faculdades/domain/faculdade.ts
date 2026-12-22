export type SituacaoDaFaculdade = 'ATIVA' | 'SUGERIDA';

/** GET /faculdades/catalogo. `alunos`: quantos escolheram a faculdade no perfil. */
export interface FaculdadeDoCatalogo {
  id: number;
  nome: string;
  sigla: string | null;
  cidade: string | null;
  uf: string | null;
  situacao: SituacaoDaFaculdade;
  alunos: number;
  criadaEm: string;
}

export interface DadosDaFaculdade {
  nome: string;
  sigla: string | null;
  cidade: string | null;
  uf: string | null;
}

export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR',
  'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

/** Campos vazios viram nulos; o nome precisa de pelo menos 3 caracteres. */
export function limparDados(d: DadosDaFaculdade): DadosDaFaculdade | null {
  const texto = (v: string | null) => (v ?? '').replace(/\s+/g, ' ').trim() || null;
  const nome = texto(d.nome);
  if (!nome || nome.length < 3) return null;
  return { nome, sigla: texto(d.sigla), cidade: texto(d.cidade), uf: texto(d.uf)?.toUpperCase() ?? null };
}

export function dadosDe(f: FaculdadeDoCatalogo): DadosDaFaculdade {
  return { nome: f.nome, sigla: f.sigla, cidade: f.cidade, uf: f.uf };
}

/** "UFPE · Recife/PE", sem as partes vazias. */
export function detalheDaFaculdade(f: Pick<FaculdadeDoCatalogo, 'sigla' | 'cidade' | 'uf'>): string {
  const lugar = [f.cidade, f.uf].filter(Boolean).join('/');
  return [f.sigla, lugar].filter(Boolean).join(' · ');
}
