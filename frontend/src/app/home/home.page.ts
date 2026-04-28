import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import {
  HomeCategoryDto,
  HomeFeaturedFreelancerDto,
  HomeOfferDto,
  HomeStatsDto,
  HomeDataService,
} from '../services/home-data.service';
import { OfferDto, OfferProposalDto, OffersService } from '../services/offers.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  isScrolled = false;
  isLoading = false;
  errorMessage = '';
  showCreateOfferModal = false;
  isCreatingOffer = false;
  isOfferModalLoading = false;
  isSavingOffer = false;
  isSubmittingOfferProposal = false;
  isAcceptingProposal = '';
  isRejectingProposal = '';
  currentUserRole = '';
  currentUserId = '';
  pendingOfferRouteId = '';
  createOfferErrorMessage = '';
  offerModalErrorMessage = '';
  selectedOffer: OfferDto | null = null;
  selectedOfferProposals: OfferProposalDto[] = [];
  offerEditForm = {
    title: '',
    description: '',
    budget: null as number | null,
    deadline: '',
    status: 'open',
  };
  offerProposalForm = {
    amount: null as number | null,
    message: '',
  };
  offerForm = {
    title: '',
    description: '',
    budget: null as number | null,
    deadline: '',
    status: 'open',
  };

  readonly bottomNavItems: Array<{
    label: string;
    icon: string;
    route: string;
    activePrefixes: string[];
  }> = [
    { label: 'Services', icon: 'briefcase-outline', route: '/gigs', activePrefixes: ['/gigs'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/store', activePrefixes: ['/store'] },
    { label: 'Accueil', icon: 'home-outline', route: '/home', activePrefixes: ['/home'] },
    { label: 'Messages', icon: 'chatbubble-ellipses-outline', route: '/messages', activePrefixes: ['/messages'] },
    { label: 'Profil', icon: 'person-outline', route: '/client-profile', activePrefixes: ['/freelancer-profile', '/client-profile'] },
  ];

  categories: HomeCategoryDto[] = [];
  offers: OfferDto[] = [];
  featuredFreelancers: HomeFeaturedFreelancerDto[] = [];
  homeStats: HomeStatsDto = {
    freelancers: 0,
    clients: 0,
    services: 0,
    products: 0,
  };

  constructor(
    private auth: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private homeDataService: HomeDataService,
    private offersService: OffersService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.auth.init();
    this.updateProfileRoute();
    this.auth.currentUserState().subscribe((user) => {
      this.currentUserRole = user?.role || '';
      this.currentUserId = user?.id || '';
      this.updateProfileRoute();
    });
    this.currentUserRole = this.auth.currentUserSnapshot()?.role || '';
    this.currentUserId = this.auth.currentUserSnapshot()?.id || '';
    this.route.queryParamMap.subscribe((params) => {
      const offerId = params.get('offer') || '';
      this.pendingOfferRouteId = offerId;
      if (!offerId || !this.offers.length) {
        return;
      }

      this.openOfferDetailsById(offerId);
    });
    this.loadHomeData();
  }

  onScroll(event: any): void {
    const scrollTop = event.detail.scrollTop;
    this.isScrolled = scrollTop > 50;
  }

  isBottomNavItemActive(item: { route: string; activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  navigateTo(route: string): void {
    void this.router.navigateByUrl(route);
  }

  get isClient(): boolean {
    return this.currentUserRole === 'client';
  }

  get isFreelancer(): boolean {
    return this.currentUserRole === 'freelancer';
  }

  get isOfferModalOpen(): boolean {
    return !!this.selectedOffer;
  }

  get isSelectedOfferOwner(): boolean {
    return !!this.selectedOffer?.clientId && this.selectedOffer.clientId === this.currentUserId;
  }

  get canManageSelectedOffer(): boolean {
    return this.currentUserRole === 'client' && this.isSelectedOfferOwner;
  }

  get canSubmitSelectedOfferProposal(): boolean {
    return this.currentUserRole === 'freelancer' && !!this.selectedOffer && this.selectedOffer.status === 'open';
  }

  get processedSelectedOfferProposals(): OfferProposalDto[] {
    return this.selectedOfferProposals.filter((proposal) => proposal.status !== 'en_attente');
  }

  get pendingSelectedOfferProposals(): OfferProposalDto[] {
    return this.selectedOfferProposals.filter((proposal) => proposal.status === 'en_attente');
  }

  openOfferDetails(offer: OfferDto): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { offer: offer.id },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.openOfferDetailsById(offer.id, offer);
  }

  openFreelancerProfile(freelancerId: string): void {
    if (!freelancerId) {
      return;
    }

    void this.router.navigate(['/freelancer-profile', freelancerId]);
  }

  getFreelancerInitials(fullName: string): string {
    return fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'FR';
  }

  closeOfferDetails(): void {
    this.selectedOffer = null;
    this.selectedOfferProposals = [];
    this.offerModalErrorMessage = '';
    this.isOfferModalLoading = false;
    this.isSavingOffer = false;
    this.isSubmittingOfferProposal = false;
    this.isAcceptingProposal = '';
    this.isRejectingProposal = '';
    this.pendingOfferRouteId = '';
    this.resetOfferProposalForm();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { offer: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  saveSelectedOffer(): void {
    const offerId = this.selectedOffer?.id;
    if (!offerId || !this.canManageSelectedOffer || this.isSavingOffer) {
      return;
    }

    if (!this.offerEditForm.title.trim() || !this.offerEditForm.description.trim() || this.offerEditForm.budget === null || !this.offerEditForm.deadline) {
      this.offerModalErrorMessage = 'Merci de remplir tous les champs requis pour cette offre.';
      return;
    }

    this.isSavingOffer = true;
    this.offerModalErrorMessage = '';

    this.offersService
      .updateOffer(offerId, {
        title: this.offerEditForm.title.trim(),
        description: this.offerEditForm.description.trim(),
        budget: this.offerEditForm.budget,
        deadline: this.offerEditForm.deadline,
        status: this.offerEditForm.status,
      })
      .pipe(finalize(() => (this.isSavingOffer = false)))
      .subscribe({
        next: ({ offer }) => {
          this.selectedOffer = offer;
          this.syncOfferEditForm(offer);
          this.refreshOfferInList(offer);
          this.loadHomeData();
        },
        error: (error: any) => {
          this.offerModalErrorMessage = error?.error?.message || "Impossible d'enregistrer les modifications.";
        },
      });
  }

  submitSelectedOfferProposal(): void {
    const offerId = this.selectedOffer?.id;
    const amount = Number(this.offerProposalForm.amount);
    const message = this.offerProposalForm.message.trim();

    if (!offerId || !this.canSubmitSelectedOfferProposal || !message || Number.isNaN(amount) || amount < 0 || this.isSubmittingOfferProposal) {
      return;
    }

    this.isSubmittingOfferProposal = true;
    this.offerModalErrorMessage = '';

    this.offersService
      .createProposal(offerId, { amount, message })
      .pipe(finalize(() => (this.isSubmittingOfferProposal = false)))
      .subscribe({
        next: () => {
          this.resetOfferProposalForm();
        },
        error: (error: any) => {
          this.offerModalErrorMessage = error?.error?.message || "Impossible d'envoyer votre proposition.";
        },
      });
  }

  acceptSelectedProposal(proposal: OfferProposalDto): void {
    const offerId = this.selectedOffer?.id;
    if (!offerId || !proposal.id || !this.canManageSelectedOffer || this.isAcceptingProposal) {
      return;
    }

    this.isAcceptingProposal = proposal.id;
    this.offerModalErrorMessage = '';

    this.offersService
      .acceptProposal(offerId, proposal.id)
      .pipe(finalize(() => (this.isAcceptingProposal = '')))
      .subscribe({
        next: ({ offer, proposals, conversationId }) => {
          this.selectedOffer = offer;
          this.selectedOfferProposals = proposals;
          this.syncOfferEditForm(offer);
          this.refreshOfferInList(offer);
          this.loadHomeData();
          void this.router.navigate(['/messages', conversationId]);
        },
        error: (error: any) => {
          this.offerModalErrorMessage = error?.error?.message || 'Impossible d accepter cette proposition.';
        },
      });
  }

  rejectSelectedProposal(proposal: OfferProposalDto): void {
    const offerId = this.selectedOffer?.id;
    if (!offerId || !proposal.id || !this.canManageSelectedOffer || this.isRejectingProposal || proposal.status === 'acceptee') {
      return;
    }

    this.isRejectingProposal = proposal.id;
    this.offerModalErrorMessage = '';

    this.offersService
      .rejectProposal(offerId, proposal.id)
      .pipe(finalize(() => (this.isRejectingProposal = '')))
      .subscribe({
        next: ({ offer }) => {
          this.selectedOffer = offer;
          this.refreshOfferInList(offer);
          this.loadHomeData();
          this.loadSelectedOfferWorkspace();
        },
        error: (error: any) => {
          this.offerModalErrorMessage = error?.error?.message || 'Impossible de refuser cette proposition.';
        },
      });
  }

  openCreateOfferModal(): void {
    this.createOfferErrorMessage = '';
    this.offerForm = {
      title: '',
      description: '',
      budget: null,
      deadline: '',
      status: 'open',
    };
    this.showCreateOfferModal = true;
  }

  closeCreateOfferModal(): void {
    this.showCreateOfferModal = false;
  }

  submitOffer(): void {
    if (!this.offerForm.title.trim() || !this.offerForm.description.trim() || this.offerForm.budget === null || !this.offerForm.deadline) {
      this.createOfferErrorMessage = 'Merci de remplir tous les champs requis.';
      return;
    }

    this.isCreatingOffer = true;
    this.createOfferErrorMessage = '';

    this.offersService
      .createOffer({
        title: this.offerForm.title.trim(),
        description: this.offerForm.description.trim(),
        budget: this.offerForm.budget,
        deadline: this.offerForm.deadline,
        status: this.offerForm.status,
      })
      .pipe(finalize(() => (this.isCreatingOffer = false)))
      .subscribe({
        next: ({ offer }) => {
          this.showCreateOfferModal = false;
          this.offerForm = {
            title: '',
            description: '',
            budget: null,
            deadline: '',
            status: 'open',
          };
          this.offers = [offer, ...this.offers.filter((item) => item.id !== offer.id)];
          this.loadHomeData();
        },
        error: (error: any) => {
          this.createOfferErrorMessage = error?.error?.message || "Impossible de creer l'offre.";
        },
      });
  }

  retryLoad(): void {
    this.loadHomeData();
  }

  getCategoryIcon(categoryName: string): string {
    const normalized = categoryName.toLowerCase();

    if (normalized.includes('web')) return 'globe-outline';
    if (normalized.includes('mobile')) return 'phone-portrait-outline';
    if (normalized.includes('design')) return 'color-palette-outline';
    if (normalized.includes('marketing')) return 'megaphone-outline';
    if (normalized.includes('photo') || normalized.includes('video')) return 'camera-outline';

    return 'layers-outline';
  }

  getOfferStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      open: 'Ouverte',
      closed: 'Fermee',
      draft: 'Brouillon',
    };

    return labels[status] || status;
  }

  getProposalStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      en_attente: 'En attente',
      acceptee: 'Acceptee',
      refusee: 'Refusee',
    };

    return labels[status] || status;
  }

  getHeroMetricValue(type: 'categories' | 'offers'): string {
    if (type === 'categories') return `${this.categories.length}`;
    return `${this.offers.length}`;
  }

  getHeroMetricLabel(type: 'categories' | 'offers'): string {
    if (type === 'categories') return 'CATEGORIES';
    return 'OFFERS';
  }

  private loadHomeData(): void {
    this.isLoading = true;
    this.errorMessage = '';
    let homeDataFailed = false;
    let offersFailed = false;

    forkJoin({
      homeData: this.homeDataService.getHomeData().pipe(
        catchError((error) => {
          homeDataFailed = true;
          console.error('Failed to load discovery data:', error);
          return of({
            stats: { freelancers: 0, clients: 0, services: 0, products: 0 },
            categories: [],
            offers: [],
            proposals: [],
            featuredFreelancers: [],
          });
        })
      ),
      offersData: this.offersService.getOffers().pipe(
        catchError((error) => {
          offersFailed = true;
          console.error('Failed to load offers:', error);
          return of({ offers: [] });
        })
      ),
    })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ homeData, offersData }) => {
          const { stats, categories, featuredFreelancers } = homeData;
          const fallbackOffers = this.isClient ? [] : (homeData.offers || []).map((offer) => this.mapHomeOfferToOffer(offer));

          this.homeStats = stats;
          this.categories = categories;
          this.offers = offersData.offers.length > 0 ? offersData.offers : fallbackOffers;
          this.featuredFreelancers = featuredFreelancers || [];
          this.errorMessage = this.getHomeLoadErrorMessage(homeDataFailed, offersFailed);
          this.openOfferFromRouteIfNeeded();
        },
        error: (error) => {
          console.error('Failed to load home data:', error);
          this.homeStats = {
            freelancers: 0,
            clients: 0,
            services: 0,
            products: 0,
          };
          this.categories = [];
          this.offers = [];
          this.featuredFreelancers = [];
          this.errorMessage = 'Impossible de charger les donnees de la page d accueil.';
        },
      });
  }

  private updateProfileRoute(): void {
    this.bottomNavItems[this.bottomNavItems.length - 1].route = this.getProfileRoute();
  }

  private openOfferDetailsById(offerId: string, offerSummary?: OfferDto): void {
    if (!offerId) {
      return;
    }

    if (this.selectedOffer?.id === offerId && (this.selectedOfferProposals.length > 0 || !this.isSelectedOfferOwner)) {
      return;
    }

    const existingOffer = offerSummary || this.offers.find((item) => item.id === offerId) || null;

    this.isOfferModalLoading = true;
    this.offerModalErrorMessage = '';
    this.selectedOffer = existingOffer;
    this.selectedOfferProposals = [];
    this.resetOfferProposalForm();

    const canManageOffer = existingOffer?.clientId === this.currentUserId && this.currentUserRole === 'client';
    const request$ = canManageOffer
      ? this.offersService.getOfferProposals(offerId)
      : this.offersService.getOffer(offerId);

    request$
      .pipe(finalize(() => (this.isOfferModalLoading = false)))
      .subscribe({
        next: (response: any) => {
          const detailedOffer = response.offer as OfferDto;
          this.selectedOffer = detailedOffer;
          this.syncOfferEditForm(detailedOffer);
          this.selectedOfferProposals = 'proposals' in response ? response.proposals : [];
          this.refreshOfferInList(detailedOffer);
        },
        error: (error: any) => {
          this.offerModalErrorMessage = error?.error?.message || 'Impossible de charger cette offre.';
        },
      });
  }

  private loadSelectedOfferWorkspace(): void {
    const offerId = this.selectedOffer?.id;
    if (!offerId || !this.canManageSelectedOffer) {
      return;
    }

    this.offersService.getOfferProposals(offerId).subscribe({
      next: ({ offer, proposals }) => {
        this.selectedOffer = offer;
        this.selectedOfferProposals = proposals;
        this.syncOfferEditForm(offer);
      },
      error: (error: any) => {
        this.offerModalErrorMessage = error?.error?.message || 'Impossible de recharger cette offre.';
      },
    });
  }

  private syncOfferEditForm(offer: OfferDto): void {
    this.offerEditForm = {
      title: offer.title,
      description: offer.description,
      budget: offer.budget,
      deadline: offer.deadline ? offer.deadline.slice(0, 10) : '',
      status: offer.status,
    };
  }

  private resetOfferProposalForm(): void {
    this.offerProposalForm = {
      amount: null,
      message: '',
    };
  }

  private refreshOfferInList(updatedOffer: OfferDto): void {
    this.offers = this.offers.map((offer) => (offer.id === updatedOffer.id ? updatedOffer : offer));
  }

  private openOfferFromRouteIfNeeded(): void {
    const offerId = this.pendingOfferRouteId || this.route.snapshot.queryParamMap.get('offer') || '';
    if (!offerId) {
      return;
    }

    this.openOfferDetailsById(offerId);
  }

  private mapHomeOfferToOffer(offer: HomeOfferDto): OfferDto {
    return {
      id: offer.id,
      title: offer.title,
      description: offer.description,
      budget: offer.budget,
      status: offer.status,
      deadline: offer.deadline,
      createdAt: offer.createdAt,
      updatedAt: offer.createdAt,
      clientId: null,
      clientName: offer.clientName,
      proposalsCount: offer.proposalsCount,
      acceptedProposalId: null,
    };
  }

  private getHomeLoadErrorMessage(homeDataFailed: boolean, offersFailed: boolean): string {
    if (!homeDataFailed && !offersFailed) {
      return '';
    }

    if (homeDataFailed && offersFailed) {
      return 'Impossible de charger les donnees de la page d accueil.';
    }

    if (homeDataFailed) {
      return 'Certaines sections de l accueil ne sont pas disponibles pour le moment.';
    }

    return 'Les offres n ont pas pu etre rechargees completement.';
  }

  private getProfileRoute(): string {
    const currentUser = this.auth.currentUserSnapshot();
    if (currentUser?.role === 'freelancer' && currentUser.id) {
      return `/freelancer-profile/${currentUser.id}`;
    }

    return '/client-profile';
  }
}
