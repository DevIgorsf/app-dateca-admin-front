# DATECA · Painel administrativo

## Arquitetura

A referência comum está em `app-dateca-backend/docs/arquitetura/README.md`. Consulte as [convenções Angular](https://github.com/DevIgorsf/app-dateca-backend/blob/develop/docs/arquitetura/convencoes.md#angular) e o [roadmap AR7](https://github.com/DevIgorsf/app-dateca-backend/blob/develop/docs/roadmap/arquitetura.md).

Contas e Importação já seguem essa organização em `src/app/features`. Agrupe novas extrações do mesmo modo e preserve as rotas existentes. A API valida permissões e vínculos.

| Pasta | Conteúdo | O lint recusa |
|---|---|---|
| presentation | Componentes e formulários | HttpClient, clientes HTTP e endereço da API |
| application | Fachada fornecida pela tela, com carregamento, erro e uma ação por vez | HttpClient e componentes |
| infrastructure | Clientes HTTP e leitura de PDF, Word e Excel | Fachadas e componentes |
| domain | Tipos e regras puras | Angular, RxJS e as outras pastas |

As regras ficam em `eslint.config.js`, e o CI executa `npm run lint`. `pages/admin/importacao/upload` é uma tela antiga sem rota e continua fora dessa organização.

## Ambiente local

Use Node.js 24.16 e npm. Inicie a API conforme o README de app-dateca-backend. O ambiente de desenvolvimento usa http://localhost:8080.

~~~bash
npm ci
npm start -- --port 4201
~~~

Abra http://localhost:4201. Os aplicativos usam portas distintas para permitir execução simultânea.

## Verificação

~~~bash
npm run build
npx tsc --noEmit -p tsconfig.spec.json
npm test -- --watch=false --browsers=ChromeHeadless
~~~

Os testes de navegador exigem Chrome ou Chromium com CHROME_BIN configurado. O CI executa os testes, compara os testes de contrato com o outro aplicativo e, no repositório da API, percorre a [jornada completa](https://github.com/DevIgorsf/app-dateca-backend/blob/develop/docs/arquitetura/testes.md#jornada-completa). O build de produção substitui src/environments/environment.ts por environment.prod.ts. Confira o endereço da API do Railway nesse arquivo antes de publicar.
