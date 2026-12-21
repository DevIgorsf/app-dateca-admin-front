const eslint = require('@eslint/js');
const ts = require('typescript-eslint');
const angular = require('angular-eslint');

// Fronteiras de src/app/features/<funcionalidade>, descritas em docs/arquitetura/convencoes.md da API.
const http = { name: '@angular/common/http', message: 'Use a fachada da funcionalidade. O HttpClient fica em infrastructure.' };
const ambiente = { group: ['**/environments/*'], message: 'O endereço da API fica nos clientes de infrastructure.' };
const camada = (nome, message) => ({ group: ['**/' + nome + '/**'], message });
const fronteira = (pasta, opcoes) => ({
  files: ['src/app/features/*/' + pasta + '/**/*.ts'],
  ignores: ['**/*.spec.ts'],
  rules: { 'no-restricted-imports': ['error', opcoes] },
});

module.exports = ts.config(
  { ignores: ['dist/**', 'coverage/**', '.angular/**'] },
  {
    files: ['**/*.ts'],
    extends: [eslint.configs.recommended, ...ts.configs.recommended],
    plugins: { '@angular-eslint': angular.tsPlugin },
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/no-input-rename': 'error',
      '@angular-eslint/no-output-native': 'error',
      '@angular-eslint/no-output-on-prefix': 'error',
      '@angular-eslint/no-empty-lifecycle-method': 'error',
    },
  },
  fronteira('domain', { patterns: [
    { group: ['@angular/*', 'rxjs', 'rxjs/*'], message: 'O domínio não depende do framework.' }, ambiente,
    camada('service', 'O domínio não acessa serviços.'),
    camada('application', 'O domínio não conhece a fachada.'), camada('infrastructure', 'O domínio não conhece clientes.'),
    camada('presentation', 'O domínio não conhece a tela.'),
  ] }),
  fronteira('application', {
    paths: [{ ...http, importNames: ['HttpClient'] }],
    patterns: [ambiente, camada('presentation', 'A fachada não conhece a tela.')],
  }),
  fronteira('infrastructure', { patterns: [
    camada('application', 'O cliente não conhece a fachada.'), camada('presentation', 'O cliente não conhece a tela.'),
  ] }),
  fronteira('presentation', { paths: [http], patterns: [
    ambiente, { group: ['**/*.cliente'], message: 'A tela usa a fachada, não o cliente HTTP.' },
  ] }),
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended],
  }
);
