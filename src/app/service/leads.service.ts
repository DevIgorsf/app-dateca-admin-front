import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';

export const etapas = {
  NOVO: 'Novo',
  EM_CONTATO: 'Em contato',
  AGENDADO: 'Demonstração agendada',
  CONVERTIDO: 'Convertido',
  ENCERRADO: 'Encerrado',
};
export type Etapa = keyof typeof etapas;
interface Dados {
  nome: string;
  instituicao: string;
  email: string;
  telefone: string | null;
}
export interface Contato extends Dados {
  id: number;
  origem: string;
  criadoEm: string;
  situacao: Etapa;
}
@Injectable({ providedIn: 'root' })
export class LeadsService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.ApiUrl + '/api/leads';
  aviso() {
    return this.http.get<number>(this.url + '/aviso', { timeout: 12000 });
  }
  enviar(dados: Dados & { consentimento: boolean; website: string; dias: number }) {
    return this.http.post<void>(this.url, dados, { timeout: 15000 });
  }
  listar(pagina: number, situacao: Etapa | '') {
    return this.http.get<Contato[]>(this.url, { params: situacao ? { pagina, situacao } : { pagina } });
  }
  alterar(id: number, situacao: Etapa) {
    return this.http.put<void>(this.url + '/' + id, { situacao });
  }
  excluir(id: number) {
    return this.http.delete<void>(this.url + '/' + id);
  }
}
