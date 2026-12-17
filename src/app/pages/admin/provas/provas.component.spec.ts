import { AdminModule } from 'src/app/pages/admin/admin.module';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProvasComponent } from './provas.component';

describe('ProvasComponent', () => {
  let component: ProvasComponent;
  let fixture: ComponentFixture<ProvasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProvasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
