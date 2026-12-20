# DATECA · Painel administrativo

## Arquitetura

A referência comum está em `app-dateca-backend/docs/arquitetura/README.md`. Consulte as [convenções Angular](https://github.com/DevIgorsf/app-dateca-backend/blob/develop/docs/arquitetura/convencoes.md#angular) e o [roadmap AR7](https://github.com/DevIgorsf/app-dateca-backend/blob/develop/docs/roadmap/arquitetura.md).

Os primeiros fluxos são a gestão de contas e a importação de provas. Em novas extrações, agrupe por funcionalidade em `src/app/features`, separe o cliente HTTP da apresentação e preserve as rotas existentes. A API valida permissões e vínculos.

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

Os testes de navegador exigem Chrome ou Chromium com CHROME_BIN configurado. O build de produção substitui src/environments/environment.ts por environment.prod.ts. Confira o endereço da API do Railway nesse arquivo antes de publicar.
