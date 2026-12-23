import { AdminModule } from 'src/app/pages/admin/admin.module';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { of } from 'rxjs';
import { UserService } from 'src/app/service/auth/user.service';
import { SidebarComponent } from './sidebar.component';

describe('SidebarComponent', () => {
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: UserService, useValue: { retornaUsuario: () => of({ role: 'PROFESSOR' }) } }],
    })
    .compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('abre as próprias provas no menu do professor sem oferecer a administração de provas', () => {
    expect(fixture.nativeElement.querySelector('a[href="/admin/minhas-provas"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[href="/admin/prova"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/admin/importacao"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/admin/professor"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/admin/aluno"]')).toBeNull();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
