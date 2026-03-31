import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';
import {
  HomeCategoryDto,
  HomeDataService,
  HomeOfferDto,
  HomeProposalDto,
} from '../services/home-data.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  isAuthenticated = false;
  isProfileMenuOpen = false;
  isScrolled = false;
  isLoading = false;
  errorMessage = '';
  readonly profileAvatar = 'https://i.pravatar.cc/120?img=11';
  unreadNotificationsCount = 3;

  readonly bottomNavItems: Array<{
    label: string;
    icon: string;
    route: string;
    activePrefixes: string[];
  }> = [
    { label: 'Services', icon: 'briefcase-outline', route: '/home', activePrefixes: ['/services'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/store', activePrefixes: ['/store'] },
    { label: 'Accueil', icon: 'home-outline', route: '/home', activePrefixes: ['/home'] },
    { label: 'Messages', icon: 'chatbubble-ellipses-outline', route: '/messages', activePrefixes: ['/messages'] },
    { label: 'Profil', icon: 'person-outline', route: '/client-profile', activePrefixes: ['/freelancer-profile', '/client-profile'] },
  ];

  categories: HomeCategoryDto[] = [];
  offers: HomeOfferDto[] = [];
  proposals: HomeProposalDto[] = [];

  constructor(
    private auth: AuthService,
    private router: Router,
    private homeDataService: HomeDataService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.auth.init();
    this.updateProfileRoute();
    this.auth.authState().subscribe((isAuthenticated) => {
      this.isAuthenticated = isAuthenticated;
    });
    this.auth.currentUserState().subscribe(() => this.updateProfileRoute());
    this.loadHomeData();
  }

  onScroll(event: any): void {
    const scrollTop = event.detail.scrollTop;
    this.isScrolled = scrollTop > 50;
  }

  toggleProfileMenu(): void {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
  }

  closeProfileMenu(): void {
    this.isProfileMenuOpen = false;
  }

  goToProfile(): void {
    this.closeProfileMenu();
    void this.router.navigateByUrl(this.getProfileRoute());
  }

  async logout(): Promise<void> {
    this.closeProfileMenu();
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  isBottomNavItemActive(item: { route: string; activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  navigateTo(route: string): void {
    void this.router.navigateByUrl(route);
  }

  openNotifications(): void {}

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

  getHeroMetricValue(type: 'categories' | 'offers' | 'proposals'): string {
    if (type === 'categories') return `${this.categories.length}`;
    if (type === 'offers') return `${this.offers.length}`;
    return `${this.proposals.length}`;
  }

  getHeroMetricLabel(type: 'categories' | 'offers' | 'proposals'): string {
    if (type === 'categories') return 'CATEGORIES';
    if (type === 'offers') return 'OFFERS';
    return 'PROPOSALS';
  }

  private loadHomeData(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.homeDataService
      .getHomeData()
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ categories, offers, proposals }) => {
          this.categories = categories;
          this.offers = offers;
          this.proposals = proposals;
        },
        error: (error) => {
          console.error('Failed to load home data:', error);
          this.categories = [];
          this.offers = [];
          this.proposals = [];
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
