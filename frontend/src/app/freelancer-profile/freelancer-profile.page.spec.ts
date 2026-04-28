import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { FreelancerProfilePage } from './freelancer-profile.page';
import { FreelancersService } from '../services/freelancers.service';
import { MessagesService } from '../messages/messages.service';
import { AuthService } from '../services/auth.service';

describe('FreelancerProfilePage', () => {
  let component: FreelancerProfilePage;
  let fixture: ComponentFixture<FreelancerProfilePage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FreelancerProfilePage],
      imports: [IonicModule.forRoot()],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: () => 'test-id',
              },
            },
          },
        },
        {
          provide: FreelancersService,
          useValue: {
            getFreelancer: () =>
              of({
                freelancer: {
                  id: 'test-id',
                  full_name: 'Test Freelancer',
                  nom: 'Test',
                  prenom: 'Freelancer',
                  email: 'test@example.com',
                  role: 'freelancer',
                  status: 'active',
                  bio: '',
                  skills: [],
                  cvUrl: '',
                  portfolioLinks: [],
                  validationStatus: 'approved',
                  reviews: [],
                  createdAt: null,
                  updatedAt: null,
                },
              }),
            createReview: () =>
              of({
                review: {
                  id: 'review-1',
                  authorName: 'Client',
                  comment: 'Top',
                  gig_id: null,
                  product_id: null,
                  createdAt: null,
                },
              }),
          },
        },
        {
          provide: MessagesService,
          useValue: {
            createConversation: () => of({ conversation: { id: 'conversation-1' } }),
          },
        },
        {
          provide: Router,
          useValue: {
            navigate: () => Promise.resolve(true),
          },
        },
        {
          provide: AuthService,
          useValue: {
            currentUserSnapshot: () => ({ id: 'client-id', role: 'client' }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FreelancerProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
