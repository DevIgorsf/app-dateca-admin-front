import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { Chamado, Filtros, ItemDaFila, parametrosDaFila, Pessoa } from '../domain/chamado';

const API = environment.ApiUrl + '/admin/chamados';

@Injectable({ providedIn: 'root' })
export class ChamadosCliente {
  private readonly http = inject(HttpClient);

  fila(filtros: Filtros) {
    return this.http.get<{ content: ItemDaFila[]; totalElements: number }>(API, { params: parametrosDaFila(filtros) });
  }

  abertos() {
    return this.http.get<{ abertos: number }>(`${API}/contagem`).pipe(map(r => r.abertos));
  }

  responsaveis() {
    return this.http.get<Pessoa[]>(`${API}/responsaveis`);
  }

  detalhe(id: number) {
    return this.http.get<Chamado>(`${API}/${id}`);
  }

  responder(id: number, texto: string, aguardarAluno: boolean, imagens: File[]) {
    const corpo = new FormData();
    corpo.append('dados', new Blob([JSON.stringify({ texto, aguardarAluno })], { type: 'application/json' }));
    imagens.forEach(imagem => corpo.append('anexos', imagem));
    return this.http.post<Chamado>(`${API}/${id}/mensagens`, corpo);
  }

  anotar(id: number, texto: string) {
    return this.http.post<Chamado>(`${API}/${id}/notas`, { texto });
  }

  mudar(id: number, campo: 'status' | 'prioridade' | 'responsavel', valor: string | number | null, revisao: number) {
    return this.http.put<Chamado>(`${API}/${id}/${campo}`, { [campo]: valor, revisao });
  }

  /** A imagem exige o token, por isso não vai direto no endereço do img. */
  anexo(chamado: number, anexo: number) {
    return this.http.get(`${API}/${chamado}/anexos/${anexo}`, { responseType: 'blob' });
  }
}
