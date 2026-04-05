import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../services/auth.service';
import {
  HomeCategoryDto,
  HomeFeaturedFreelancerDto,
  HomeDataService,
} from '../services/home-data.service';
import { OfferDto, OffersService } from '../services/offers.service';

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
  currentUserRole = '';
  createOfferErrorMessage = '';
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

  constructor(
    private auth: AuthService,
    private router: Router,
    private homeDataService: HomeDataService,
    private offersService: OffersService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.auth.init();
    this.updateProfileRoute();
    this.auth.currentUserState().subscribe((user) => {
      this.currentUserRole = user?.role || '';
      this.updateProfileRoute();
    });
    this.currentUserRole = this.auth.currentUserSnapshot()?.role || '';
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

  openOfferDetails(offerId: string): void {
    void this.router.navigate(['/project-detail', 'offer', offerId]);
  }

  openFreelancerProfile(freelancerId: string): void {
    void this.router.navigate(['/freelancer-profile', freelancerId]);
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

    forkJoin({
      homeData: this.homeDataService.getHomeData(),
      offersData: this.offersService.getOffers(),
    })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ homeData, offersData }) => {
          const { categories, featuredFreelancers } = homeData;
          this.categories = categories;
          this.offers = offersData.offers;
          this.featuredFreelancers = featuredFreelancers;
        },
        error: (error) => {
          console.error('Failed to load home data:', error);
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

  private getProfileRoute(): string {
    const currentUser = this.auth.currentUserSnapshot();
    if (currentUser?.role === 'freelancer' && currentUser.id) {
      return `/freelancer-profile/${currentUser.id}`;
    }

    return '/client-profile';
  }
}
