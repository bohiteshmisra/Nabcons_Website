import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AgriLivestockFisheries } from './agri-livestock-fisheries';

describe('AgriLivestockFisheries', () => {
  let component: AgriLivestockFisheries;
  let fixture: ComponentFixture<AgriLivestockFisheries>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgriLivestockFisheries],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AgriLivestockFisheries);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
