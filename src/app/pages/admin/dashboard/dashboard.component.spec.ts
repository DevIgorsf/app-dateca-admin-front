import { AdminModule } from 'src/app/pages/admin/admin.module';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('não consulta contagens administrativas sem o papel de administrador', () => {
    TestBed.inject(HttpTestingController).expectNone(req => req.url.endsWith('/dados'));
    expect(fixture.nativeElement.querySelector('a[href="/admin/desempenho"]')).toBeTruthy();
  });

  it('should create' , () => {
    expect(component).toBeTruthy();
  });
});
