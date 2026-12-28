import { AdminModule } from 'src/app/pages/admin/admin.module';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserService } from 'src/app/service/auth/user.service';

import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let http: HttpTestingController;

  async function montar(admin: boolean) {
    await TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: UserService, useValue: { admin, gestor: false } },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('professor vê o próprio painel, sem as contagens administrativas nem a troca de visão', async () => {
    await montar(false);
    http.expectNone(req => req.url.endsWith('/admin/painel/resumo'));
    http.expectOne(req => req.url.endsWith('/prova/professor'));
    expect(fixture.nativeElement.querySelector('a[href="/admin/desempenho"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[aria-label="Visão do painel"]')).toBeNull();
    expect(texto()).toContain('Área do professor');
  });

  it('administrador abre a gestão e troca para a visão do professor com as próprias provas', async () => {
    await montar(true);
    expect(component.visao()).toBe('admin');
    expect(http.match(req => req.url.endsWith('/admin/painel/resumo')).length).toBe(1);
    http.expectNone(req => req.url.endsWith('/prova/professor'));

    component.trocar('professor');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.visao()).toBe('professor');
    http.expectOne(req => req.url.endsWith('/prova/professor'));
    http.expectNone(req => req.url.includes('/convites'));
    expect(texto()).toContain('como um professor o vê');
    expect(fixture.nativeElement.querySelector('button[aria-pressed="true"]').textContent).toContain('Professor');
  });
});
