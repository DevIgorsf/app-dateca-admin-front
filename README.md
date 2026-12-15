# DATECA · Painel administrativo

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
