import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { ConviteAberto, Minha, Origem, PapelNaInstituicao, Pessoas } from '../domain/pessoas';

const API = environment.ApiUrl;

@Injectable({ providedIn: 'root' })
export class PessoasCliente {
  private readonly http = inject(HttpClient);

  pessoas(o: Origem) {
    return this.http.get<Pessoas>(API + o.leitura);
  }

  convidar(o: Origem, email: string, papel: PapelNaInstituicao) {
    return this.http.post<Pessoas>(`${API}${o.base}/convites`, { email, papel });
  }

  cancelar(o: Origem, convite: number) {
    return this.http.post<Pessoas>(`${API}${o.base}/convites/${convite}/cancelar`, null);
  }

  remover(o: Origem, membro: number) {
    return this.http.post<Pessoas>(`${API}${o.base}/membros/${membro}/remover`, null);
  }

  minha() {
    return this.http.get<Minha>(`${API}/convites`);
  }

  aceitar(convite: number) {
    return this.http.post<Minha>(`${API}/convites/${convite}/aceitar`, null);
  }

  recusar(convite: number) {
    return this.http.post<Minha>(`${API}/convites/${convite}/recusar`, null);
  }

  sair() {
    return this.http.post<Minha>(`${API}/convites/sair`, null);
  }

  abrir(token: string) {
    return this.http.post<ConviteAberto>(`${API}/convites/abrir`, { token });
  }

  cadastrar(token: string, nome: string, senha: string, telefone?: string, matricula?: number) {
    return this.http.post<ConviteAberto>(`${API}/convites/cadastro`, { token, nome, senha, telefone, matricula });
  }
}
