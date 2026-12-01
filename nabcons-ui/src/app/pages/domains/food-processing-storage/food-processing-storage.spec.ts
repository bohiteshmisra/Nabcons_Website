import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FoodProcessingStorage } from './food-processing-storage';

describe('FoodProcessingStorage', () => {
  let component: FoodProcessingStorage;
  let fixture: ComponentFixture<FoodProcessingStorage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FoodProcessingStorage],
    }).compileComponents();

    fixture = TestBed.createComponent(FoodProcessingStorage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
