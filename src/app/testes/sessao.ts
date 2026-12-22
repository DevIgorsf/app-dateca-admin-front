/** Token sem assinatura válida. Serve só para o cliente ler o perfil nos testes. */
export function entrarComo(role: 'ADMIN' | 'PROFESSOR' | 'STUDENT' | 'GESTOR') {
  const dados = { sub: '20260001', role, exp: Math.floor(Date.now() / 1000) + 3600 };
  sessionStorage.setItem('token', 'h.' + btoa(JSON.stringify(dados)) + '.s');
}

export function sairDaSessao() {
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('refreshToken');
}
