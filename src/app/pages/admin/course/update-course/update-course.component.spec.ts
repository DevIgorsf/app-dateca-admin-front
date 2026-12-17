import { AdminModule } from 'src/app/pages/admin/admin.module';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UpdateCourseComponent } from './update-course.component';

describe('UpdateCourseComponent', () => {
  let component: UpdateCourseComponent;
  let fixture: ComponentFixture<UpdateCourseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } } },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(UpdateCourseComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('aguarda os dados para exibir o formulário preenchido', () => {
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    TestBed.inject(HttpTestingController).expectOne(req => req.url.endsWith('/materia/1')).flush({ name: 'Cálculo', code: 'MAT', semester: 1, professorList: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[formControlName="name"]').value).toBe('Cálculo');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
