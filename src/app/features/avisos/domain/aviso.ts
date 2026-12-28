/** Aviso da central do painel. `tipo` é a categoria. */
export interface AvisoDoPainel {
  id: number;
  tipo: string;
  titulo: string;
  mensagem: string;
  /** Rota do painel, como /admin/denuncias. */
  link: string | null;
  criadaEm: string;
  lida: boolean;
}

/** Uma categoria e a escolha da pessoa. As obrigatórias (`opcional: false`) ficam sempre ligadas. */
export interface PreferenciaDeAviso {
  categoria: string;
  rotulo: string;
  ligada: boolean;
  opcional: boolean;
  celular: boolean;
}

/** Intervalo do polling da contagem. Sem WebSocket, por decisão do projeto. */
export const INTERVALO_POLLING_MS = 60_000;

const ICONES: Record<string, string> = {
  ALUNO_ENTROU_NA_TURMA: 'bi-person-plus',
  RESPOSTAS_NA_APLICACAO: 'bi-clipboard-check',
  DENUNCIA_DE_PROVA: 'bi-flag',
  FACULDADE_SUGERIDA: 'bi-mortarboard',
  CONVITE_ACEITO: 'bi-envelope-check',
  CHAMADO_RECEBIDO: 'bi-life-preserver',
};

export function iconeDoAviso(tipo: string): string {
  return ICONES[tipo] ?? 'bi-bell';
}

/** "agora", "há 5 min", "há 3 h", "há 2 dias". */
export function haQuantoTempo(data: string, agora = new Date()): string {
  const minutos = Math.max(0, Math.floor((agora.getTime() - new Date(data).getTime()) / 60_000));
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`;
}

export function rotuloDoSino(naoLidas: number): string {
  if (naoLidas === 0) return 'Notificações, nenhuma nova';
  return `Notificações, ${naoLidas} ${naoLidas === 1 ? 'nova' : 'novas'}`;
}

/** Só rotas do próprio painel: um link de fora nunca é seguido. */
export function rotaInterna(link: string | null): string | null {
  return link && link.startsWith('/admin') ? link : null;
}
