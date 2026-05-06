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
type GigEditForm = {
  title: string;
  description: string;
  price: string;
  tagsText: string;
  categoriesText: string;
};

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
  isUploadingCv = false;
  isSavingProfile = false;
  isSubmittingProfile = false;
  isRenewingSubscription = false;
  savingGigId = '';
  errorMessage = '';
  reviewErrorMessage = '';
  profileErrorMessage = '';
  profileSuccessMessage = '';
  gigErrorMessage = '';
  gigSuccessMessage = '';
  reviewComment = '';
  selectedTab = 'portfolio';
  editForm = {
    bio: '',
    skillsText: '',
    portfolioText: '',
  };
  selectedCvName = '';
  editingGigId = '';
  gigEditForm: GigEditForm = this.createEmptyGigEditForm();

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

  get validationStatusLabel(): string {
    const status = this.freelancer?.validationStatus || 'draft';
    return {
      draft: 'Brouillon',
      pending: 'En attente',
      approved: 'Approuve',
      rejected: 'Refuse',
    }[status] || status;
  }

  get canSubmitProfile(): boolean {
    if (!this.isOwnProfile || !this.freelancer) {
      return false;
    }

    return (
      this.canManageFreelancerSpace &&
      this.freelancer.validationStatus !== 'pending' &&
      this.freelancer.validationStatus !== 'approved'
    );
  }

  get subscriptionStatusLabel(): string {
    const status = this.freelancer?.subscription?.status || 'expired';
    return {
      trial: 'Essai gratuit',
      active: 'Abonnement actif',
      expired: 'Paiement requis',
      not_applicable: 'Non applicable',
    }[status] || status;
  }

  get canManageFreelancerSpace(): boolean {
    if (!this.isOwnProfile) {
      return true;
    }

    return !!this.freelancer?.subscription?.canAccessFeatures;
  }

  get isSubscriptionExpired(): boolean {
    return this.isOwnProfile && !!this.freelancer?.subscription?.needsPayment;
  }

  get subscriptionAccessDeadlineLabel(): string {
    const subscription = this.freelancer?.subscription;
    if (!subscription) {
      return '';
    }

    if (subscription.status === 'active') {
      return subscription.currentPeriodEndsAt
        ? `Actif jusqu'au ${this.formatShortDate(subscription.currentPeriodEndsAt)}`
        : 'Abonnement actif';
    }

    if (subscription.status === 'trial') {
      return subscription.trialEndsAt
        ? `Essai jusqu'au ${this.formatShortDate(subscription.trialEndsAt)}`
        : `Essai gratuit de ${subscription.trialDays} jours`;
    }

    return "L'essai gratuit est termine.";
  }

  get subscriptionDescription(): string {
    const subscription = this.freelancer?.subscription;
    if (!subscription) {
      return '';
    }

    if (subscription.status === 'active') {
      return `Votre formule ${subscription.planName} est active. Les outils freelancer restent disponibles pendant ${subscription.daysLeft} jour(s).`;
    }

    if (subscription.status === 'trial') {
      return `Vous testez l'application gratuitement pendant un mois. Il vous reste ${subscription.daysLeft} jour(s) avant de passer a l'abonnement.`;
    }

    return `Pour continuer a modifier votre profil, vos services et envoyer des propositions, activez ${subscription.planName} a ${subscription.monthlyPriceTnd} TND par mois.`;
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

  openMyServices(): void {
    if (!this.isOwnProfile) {
      return;
    }

    void this.router.navigate(['/gigs'], { queryParams: { mine: '1' } });
  }

  startEditingGig(gigId: string): void {
    const gig = this.freelancer?.gigs?.find((item) => item.id === gigId);
    if (!gig) {
      return;
    }

    this.editingGigId = gigId;
    this.gigErrorMessage = '';
    this.gigSuccessMessage = '';
    this.gigEditForm = {
      title: gig.title || '',
      description: gig.description || '',
      price: `${gig.price ?? ''}`,
      tagsText: (gig.tags || []).join(', '),
      categoriesText: (gig.categories || []).join(', '),
    };
  }

  cancelGigEdit(): void {
    this.editingGigId = '';
    this.savingGigId = '';
    this.gigErrorMessage = '';
    this.gigSuccessMessage = '';
    this.gigEditForm = this.createEmptyGigEditForm();
  }

  saveGig(gigId: string): void {
    if (!this.isOwnProfile || this.savingGigId) {
      return;
    }
    if (!this.canManageFreelancerSpace) {
      this.gigErrorMessage = "Votre essai gratuit est termine. Activez l'abonnement pour modifier vos services.";
      return;
    }

    const price = Number(this.gigEditForm.price);
    if (!Number.isFinite(price)) {
      this.gigErrorMessage = 'Le prix doit etre un nombre valide.';
      return;
    }

    this.savingGigId = gigId;
    this.gigErrorMessage = '';
    this.gigSuccessMessage = '';

    this.freelancersService
      .updateMyGig(gigId, {
        title: this.gigEditForm.title.trim(),
        description: this.gigEditForm.description.trim(),
        price,
        tags: this.parseTextareaList(this.gigEditForm.tagsText),
        categories: this.parseTextareaList(this.gigEditForm.categoriesText),
      })
      .pipe(finalize(() => (this.savingGigId = '')))
      .subscribe({
        next: ({ gig }) => {
          this.patchGigInFreelancer(gig);
          this.gigSuccessMessage = 'Service mis a jour. Il repasse en attente de validation.';
          this.editingGigId = gigId;
          this.gigEditForm = {
            title: gig.title || '',
            description: gig.description || '',
            price: `${gig.price ?? ''}`,
            tagsText: (gig.tags || []).join(', '),
            categoriesText: (gig.categories || []).join(', '),
          };
        },
        error: (error) => {
          this.gigErrorMessage = error?.error?.message || 'Impossible de modifier ce service.';
        },
      });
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
        next: () => this.loadFreelancer(true),
        error: (error) => {
          this.errorMessage = error?.error?.message || "Impossible de mettre a jour la photo.";
        },
      });
  }

  onCvSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.isOwnProfile || this.isUploadingCv) {
      return;
    }

    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.profileErrorMessage = 'Le CV doit etre un fichier PDF.';
      input.value = '';
      return;
    }

    this.isUploadingCv = true;
    this.freelancersService
      .uploadMyCv(file)
      .pipe(finalize(() => (this.isUploadingCv = false)))
      .subscribe({
        next: ({ freelancer }) => {
          this.selectedCvName = file.name;
          this.profileSuccessMessage = 'CV mis a jour avec succes.';
          this.applyFreelancer(freelancer);
          input.value = '';
        },
        error: (error) => {
          this.profileErrorMessage = error?.error?.message || 'Impossible de televerser le CV.';
          input.value = '';
        },
      });
  }

  saveProfile(): void {
    if (!this.isOwnProfile || !this.freelancer || this.isSavingProfile) {
      return;
    }
    if (!this.canManageFreelancerSpace) {
      this.profileErrorMessage = "Votre essai gratuit est termine. Activez l'abonnement pour mettre a jour votre profil.";
      return;
    }

    this.isSavingProfile = true;
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    this.freelancersService
      .updateMyProfile({
        bio: this.editForm.bio.trim(),
        skills: this.parseTextareaList(this.editForm.skillsText),
        portfolioLinks: this.parseTextareaList(this.editForm.portfolioText),
      })
      .pipe(finalize(() => (this.isSavingProfile = false)))
      .subscribe({
        next: ({ freelancer }) => {
          this.profileSuccessMessage = 'Profil freelance enregistre.';
          this.applyFreelancer(freelancer);
          this.selectedTab = 'about';
        },
        error: (error) => {
          this.profileErrorMessage = error?.error?.message || 'Impossible de sauvegarder le profil.';
        },
      });
  }

  submitProfileForReview(): void {
    if (!this.canSubmitProfile || this.isSubmittingProfile) {
      return;
    }

    this.isSubmittingProfile = true;
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    this.freelancersService
      .submitMyProfile()
      .pipe(finalize(() => (this.isSubmittingProfile = false)))
      .subscribe({
        next: ({ freelancer }) => {
          this.profileSuccessMessage = 'Profil envoye a l admin pour validation.';
          this.applyFreelancer(freelancer);
        },
        error: (error) => {
          this.profileErrorMessage = error?.error?.message || 'Impossible de soumettre le profil.';
        },
      });
  }

  renewSubscription(): void {
    if (!this.isOwnProfile || this.isRenewingSubscription) {
      return;
    }

    this.isRenewingSubscription = true;
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    this.freelancersService
      .renewMySubscription()
      .pipe(finalize(() => (this.isRenewingSubscription = false)))
      .subscribe({
        next: ({ freelancer }) => {
          this.profileSuccessMessage = 'Abonnement active pour 30 jours supplementaires.';
          this.applyFreelancer(freelancer);
        },
        error: (error) => {
          this.profileErrorMessage = error?.error?.message || "Impossible d'activer l'abonnement.";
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
          this.loadFreelancer(true);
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

  private loadFreelancer(forceRefresh = false): void {
    const freelancerId = this.route.snapshot.paramMap.get('id') ?? '';
    const currentUser = this.authService.currentUserSnapshot();
    this.isLoading = true;
    this.errorMessage = '';

    if (!freelancerId) {
      if (currentUser?.role === 'freelancer' && currentUser.id) {
        this.loadFreelancerById(currentUser.id, forceRefresh);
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

    this.loadFreelancerById(freelancerId, forceRefresh);
  }

  private loadFreelancerById(freelancerId: string, forceRefresh = false): void {
    this.freelancersService
      .getFreelancer(freelancerId, forceRefresh)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ freelancer }) => {
          this.applyFreelancer(freelancer);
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

  private applyFreelancer(freelancer: FreelancerProfileDto): void {
    this.freelancer = this.toViewModel(freelancer);
    this.syncOwnProfileState();
    if (this.isOwnProfile) {
      void this.authService.syncCurrentUser({
        id: freelancer.id,
        subscription: freelancer.subscription || null,
      });
    }
    this.editForm = {
      bio: freelancer.bio || '',
      skillsText: (freelancer.skills || []).join(', '),
      portfolioText: (freelancer.portfolioLinks || []).join('\n'),
    };
    this.selectedCvName = this.extractFileName(freelancer.cvUrl);
  }

  private patchGigInFreelancer(updatedGig: NonNullable<FreelancerProfileDto['gigs']>[number]): void {
    if (!this.freelancer?.gigs) {
      return;
    }

    const nextGigs = this.freelancer.gigs.map((gig) => (gig.id === updatedGig.id ? updatedGig : gig));
    this.applyFreelancer({
      ...this.freelancer,
      gigs: nextGigs,
    });
  }

  private createEmptyGigEditForm(): GigEditForm {
    return {
      title: '',
      description: '',
      price: '',
      tagsText: '',
      categoriesText: '',
    };
  }

  private parseTextareaList(value: string): string[] {
    return value
      .split(/\n|,|;/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private extractFileName(url: string | null | undefined): string {
    if (!url) {
      return '';
    }

    try {
      return decodeURIComponent(url.split('/').pop() || '');
    } catch {
      return url.split('/').pop() || '';
    }
  }

  private formatShortDate(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }
}
