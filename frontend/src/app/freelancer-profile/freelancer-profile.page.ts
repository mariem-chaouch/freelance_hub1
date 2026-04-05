import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { MessagesService } from '../messages/messages.service';
import { AuthService } from '../services/auth.service';
import { FreelancerProfileDto, FreelancersService } from '../services/freelancers.service';

type PortfolioItem = {
  id: string;
  title: string;
  url: string;
  image: string;
  description: string;
  price?: number;
  tags: string[];
  isExternal: boolean;
};
type BadgeItem = { name: string; icon: string };
type ReviewItem = { id: string; authorName: string; comment: string; createdAt: string | null };

type FreelancerViewModel = FreelancerProfileDto & {
  portfolio: PortfolioItem[];
  reviewsData: ReviewItem[];
  badges: BadgeItem[];
  availability: string;
  joinedLabel: string;
};

@Component({
  selector: 'app-freelancer-profile',
  standalone: false,
  templateUrl: './freelancer-profile.page.html',
  styleUrls: ['./freelancer-profile.page.scss'],
})
export class FreelancerProfilePage {
  isOwnProfile = false;
  isLoading = false;
  isContactLoading = false;
  isSubmittingReview = false;
  isUploadingAvatar = false;
  errorMessage = '';
  reviewErrorMessage = '';
  reviewComment = '';
  selectedTab = 'portfolio';

  freelancer: FreelancerViewModel | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private freelancersService: FreelancersService,
    private messagesService: MessagesService,
    private authService: AuthService,
  ) {}

  ionViewWillEnter(): void {
    this.loadFreelancer();
  }

  get avatarUrl(): string {
    return this.freelancer?.avatarUrl || '';
  }

  get initials(): string {
    const parts = this.fullName.split(' ').filter(Boolean);
    const first = parts[0]?.charAt(0) || 'F';
    const second = parts[1]?.charAt(0) || '';
    return `${first}${second}`.toUpperCase();
  }

  get fullName(): string {
    return this.freelancer?.full_name || 'Freelancer';
  }

  get primarySkill(): string {
    return this.freelancer?.skills[0] || 'Freelancer';
  }

  get hasPortfolio(): boolean {
    return !!this.freelancer?.portfolio.length;
  }

  get reviewItems(): ReviewItem[] {
    return this.freelancer?.reviewsData || [];
  }

  get canLeaveReview(): boolean {
    const currentUser = this.authService.currentUserSnapshot();
    return !!this.freelancer?.id && !this.isOwnProfile && currentUser?.role === 'client';
  }

  contactFreelancer(): void {
    if (this.isOwnProfile || this.isContactLoading || !this.freelancer?.id) {
      return;
    }

    this.isContactLoading = true;
    this.errorMessage = '';

    this.messagesService
      .createConversation(this.freelancer.id)
      .pipe(finalize(() => (this.isContactLoading = false)))
      .subscribe({
        next: ({ conversation }) => {
          void this.router.navigate(['/messages', conversation.id]);
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de demarrer la conversation.';
        },
      });
  }

  hireFreelancer(): void {}

  async shareProfile(): Promise<void> {
    const profileUrl = typeof window !== 'undefined' ? window.location.href : '';
    const nav = typeof window !== 'undefined' ? window.navigator : null;

    if (nav?.share) {
      await nav.share({
        title: this.fullName,
        text: `Decouvrez le profil de ${this.fullName}`,
        url: profileUrl,
      });
      return;
    }

    if (nav?.clipboard && profileUrl) {
      await nav.clipboard.writeText(profileUrl);
    }
  }

  saveFreelancer(): void {}

  reportFreelancer(): void {}

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.isOwnProfile || this.isUploadingAvatar) {
      return;
    }

    this.isUploadingAvatar = true;
    this.authService
      .uploadAvatar(file)
      .pipe(finalize(() => (this.isUploadingAvatar = false)))
      .subscribe({
        next: () => this.loadFreelancer(),
        error: (error) => {
          this.errorMessage = error?.error?.message || "Impossible de mettre a jour la photo.";
        },
      });
  }

  submitReview(): void {
    const freelancerId = this.freelancer?.id;
    const comment = this.reviewComment.trim();
    if (!freelancerId || !comment || this.isSubmittingReview || !this.canLeaveReview) {
      return;
    }

    this.isSubmittingReview = true;
    this.reviewErrorMessage = '';

    this.freelancersService
      .createReview(freelancerId, comment)
      .pipe(finalize(() => (this.isSubmittingReview = false)))
      .subscribe({
        next: () => {
          this.reviewComment = '';
          this.loadFreelancer();
        },
        error: (error) => {
          this.reviewErrorMessage = error?.error?.message || "Impossible d'envoyer votre avis.";
        },
      });
  }

  openPortfolioProject(project: PortfolioItem): void {
    if (project.isExternal) {
      void this.router.navigate(['/project-detail', 'link', project.id], {
        queryParams: {
          title: project.title,
          description: project.description,
          url: project.url,
        },
      });
      return;
    }

    void this.router.navigate(['/project-detail', 'gig', project.id]);
  }

  private loadFreelancer(): void {
    const freelancerId = this.route.snapshot.paramMap.get('id') ?? '';
    const currentUser = this.authService.currentUserSnapshot();
    this.isLoading = true;
    this.errorMessage = '';

    if (!freelancerId) {
      if (currentUser?.role === 'freelancer' && currentUser.id) {
        this.loadFreelancerById(currentUser.id);
        return;
      }

      if (currentUser?.role === 'client') {
        void this.router.navigateByUrl('/client-profile', { replaceUrl: true });
        this.isLoading = false;
        return;
      }

      this.errorMessage = 'Profil introuvable.';
      this.freelancer = null;
      this.isLoading = false;
      return;
    }

    this.loadFreelancerById(freelancerId);
  }

  private loadFreelancerById(freelancerId: string): void {
    this.freelancersService
      .getFreelancer(freelancerId)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ freelancer }) => {
          this.freelancer = this.toViewModel(freelancer);
          this.syncOwnProfileState();
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger le profil.';
          this.freelancer = null;
        },
      });
  }

  private toViewModel(freelancer: FreelancerProfileDto): FreelancerViewModel {
    const gigs = freelancer.gigs || [];
    const portfolioLinks = freelancer.portfolioLinks || [];

    return {
      ...freelancer,
      portfolio: (
        gigs.length
          ? gigs.map((gig) => ({
              id: gig.id,
              title: gig.title,
              url: '',
              description: gig.description,
              price: gig.price,
              tags: gig.tags || [],
              isExternal: false,
            }))
          : portfolioLinks.map((url, index) => ({
              id: `${index + 1}`,
              title: `Projet ${index + 1}`,
              url,
              description: 'Lien externe de portfolio.',
              price: undefined,
              tags: [],
              isExternal: true,
            }))
      ).map((item, index) => ({
        id: item.id,
        title: item.title,
        url: item.url,
        description: item.description,
        price: item.price,
        tags: item.tags,
        isExternal: item.isExternal,
        image: `https://picsum.photos/600/400?random=${index + 1}`,
      })),
      reviewsData: (freelancer.reviews || []).map((review) => ({
        id: review.id,
        authorName: review.authorName || 'Client',
        comment: review.comment,
        createdAt: review.createdAt,
      })),
      badges: [
        {
          name: freelancer.validationStatus === 'approved' ? 'Profil verifie' : 'Profil en cours',
          icon: 'shield-checkmark-outline',
        },
        {
          name: freelancer.status === 'active' ? 'Actif' : freelancer.status,
          icon: 'flash-outline',
        },
      ],
      availability: freelancer.validationStatus === 'approved' ? 'Disponible' : 'Validation en cours',
      joinedLabel: this.formatJoinedLabel(freelancer.createdAt),
    };
  }

  private formatJoinedLabel(value: string | null): string {
    if (!value) {
      return 'Date inconnue';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return 'Date inconnue';
    }

    return new Intl.DateTimeFormat('fr-FR', {
      month: 'long',
      year: 'numeric',
    }).format(date);
  }

  private syncOwnProfileState(): void {
    const currentUser = this.authService.currentUserSnapshot();
    this.isOwnProfile = !!currentUser?.id && currentUser.id === this.freelancer?.id;
  }
}
