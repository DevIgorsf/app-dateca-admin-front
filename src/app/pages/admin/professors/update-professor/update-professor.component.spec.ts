import { AdminModule } from 'src/app/pages/admin/admin.module';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UpdateProfessorComponent } from './update-professor.component';

describe('UpdateProfessorComponent', () => {
  let component: UpdateProfessorComponent;
  let fixture: ComponentFixture<UpdateProfessorComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } } },
      ],
    });
    fixture = TestBed.createComponent(UpdateProfessorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('aguarda os dados para exibir o formulário preenchido', () => {
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    TestBed.inject(HttpTestingController).expectOne(req => req.url.endsWith('/professor/1')).flush({ name: 'Ana', registrationNumber: 1, phone: '123', email: 'ana@example.com' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[formControlName="name"]').value).toBe('Ana');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
