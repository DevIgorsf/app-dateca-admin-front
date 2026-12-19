import { TestBed } from '@angular/core/testing';

import { AuthGuard, destinoImportacao } from './auth.guard';

describe('AuthGuard', () => {
  let guard: AuthGuard;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    guard = TestBed.inject(AuthGuard);
  });

  it('aceita apenas destinos internos conhecidos para a retomada', () => {
    expect(destinoImportacao('/admin/importacao')).toBeTrue();
    expect(destinoImportacao('/admin/importacao/12345678-abcd-abcd-abcd-123456789abc/revisao')).toBeTrue();
    expect(destinoImportacao('//externo.test/admin/importacao')).toBeFalse();
    expect(destinoImportacao('/admin/importacao/../professor')).toBeFalse();
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });
});
