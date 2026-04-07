import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { GigDto, GigsService } from '../services/gigs.service';
import { MessagesService } from '../messages/messages.service';

@Component({
  selector: 'app-gigs',
  templateUrl: './gigs.page.html',
  styleUrls: ['./gigs.page.scss'],
  standalone: false,
})
export class GigsPage implements OnInit {
  isScrolled = false;
  showFilters = false;
  isFetchingServices = false;
  isLoadingMore = false;
  loadError = '';
  totalServices = 0;
  totalFreelancers = 0;

  selectedCategory = '';
  selectedPriceRange = '';
  sortBy = 'recent';
  selectedQuickCategory = 'all';
  searchQuery = '';

  showCategoryDropdown = false;
  showPriceDropdown = false;
  showSortDropdown = false;

  services: ServiceItem[] = [];
  filteredServices: ServiceItem[] = [];
  displayedServices: ServiceItem[] = [];
  servicesLimit = 9;
  hasMoreServices = false;
  selectedService: ServiceItem | null = null;
  isStartingConversation = false;
  serviceModalError = '';

  categories: Category[] = [];

  quickCategories: QuickCategory[] = [
    { id: 'all', name: 'Tous', icon: 'apps-outline' },
  ];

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

  constructor(
    private router: Router,
    private auth: AuthService,
    private gigsService: GigsService,
    private messagesService: MessagesService
  ) {}

  ngOnInit(): void {
    void this.auth.init().then(() => {
      this.updateProfileRoute();
      this.loadServices();
    });
  }

  navigateTo(route: string): void {
    void this.router.navigateByUrl(route);
  }

  loadServices(): void {
    this.isFetchingServices = true;
    this.loadError = '';

    this.gigsService.getGigs().subscribe({
      next: ({ gigs }) => {
        this.services = gigs.map((gig) => this.mapGig(gig));
        this.totalServices = this.services.length;
        this.totalFreelancers = new Set(
          this.services.map((service) => service.sellerId).filter((sellerId) => !!sellerId)
        ).size;
        this.syncCategories();
        this.applyFilters();
      },
      error: (error) => {
        console.error('Failed to load gigs:', error);
        this.services = [];
        this.filteredServices = [];
        this.displayedServices = [];
        this.categories = [];
        this.quickCategories = [{ id: 'all', name: 'Tous', icon: 'apps-outline' }];
        this.hasMoreServices = false;
        this.totalServices = 0;
        this.totalFreelancers = 0;
        this.loadError = 'Impossible de charger les services pour le moment.';
        this.isFetchingServices = false;
      },
      complete: () => {
        this.isFetchingServices = false;
      },
    });
  }

  onSearch(event: any): void {
    this.searchQuery = event.detail.value || '';
    this.applyFilters();
  }

  applyFilters(): void {
    let filtered = [...this.services];

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter((service) =>
        service.title.toLowerCase().includes(query) ||
        service.description.toLowerCase().includes(query) ||
        service.sellerName.toLowerCase().includes(query) ||
        service.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    if (this.selectedCategory) {
      filtered = filtered.filter((service) => service.category === this.selectedCategory);
    }

    if (this.selectedQuickCategory !== 'all' && !this.selectedCategory) {
      filtered = filtered.filter((service) => service.category === this.selectedQuickCategory);
    }

    if (this.selectedPriceRange) {
      if (this.selectedPriceRange === '100+') {
        filtered = filtered.filter((service) => service.price >= 100);
      } else {
        const [min, max] = this.selectedPriceRange.split('-');
        filtered = filtered.filter(
          (service) => service.price >= parseInt(min, 10) && service.price <= parseInt(max, 10)
        );
      }
    }

    switch (this.sortBy) {
      case 'price-asc':
        filtered.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        filtered.sort((a, b) => b.price - a.price);
        break;
      case 'popular':
        filtered.sort((a, b) => b.reviewsCount - a.reviewsCount || b.rating - a.rating);
        break;
      case 'recent':
      default:
        filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        break;
    }

    this.filteredServices = filtered;
    this.servicesLimit = 9;
    this.updateDisplayedServices();
  }

  resetFilters(): void {
    this.selectedCategory = '';
    this.selectedPriceRange = '';
    this.sortBy = 'recent';
    this.selectedQuickCategory = 'all';
    this.searchQuery = '';
    this.closeDropdowns();
    this.applyFilters();
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  selectQuickCategory(categoryId: string): void {
    this.selectedQuickCategory = categoryId;
    if (categoryId !== 'all') {
      this.selectedCategory = '';
    }
    this.applyFilters();
  }

  toggleCategoryDropdown(): void {
    this.showCategoryDropdown = !this.showCategoryDropdown;
    this.showPriceDropdown = false;
    this.showSortDropdown = false;
  }

  togglePriceDropdown(): void {
    this.showPriceDropdown = !this.showPriceDropdown;
    this.showCategoryDropdown = false;
    this.showSortDropdown = false;
  }

  toggleSortDropdown(): void {
    this.showSortDropdown = !this.showSortDropdown;
    this.showCategoryDropdown = false;
    this.showPriceDropdown = false;
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.showCategoryDropdown = false;
    this.applyFilters();
  }

  selectPriceRange(priceRange: string): void {
    this.selectedPriceRange = priceRange;
    this.showPriceDropdown = false;
    this.applyFilters();
  }

  selectSort(sort: string): void {
    this.sortBy = sort;
    this.showSortDropdown = false;
    this.applyFilters();
  }

  getPriceLabel(): string {
    const labels: Record<string, string> = {
      '': 'Tous les prix',
      '0-20': 'Moins de 20 EUR',
      '20-50': '20 EUR - 50 EUR',
      '50-100': '50 EUR - 100 EUR',
      '100+': '100 EUR et plus',
    };
    return labels[this.selectedPriceRange] || 'Tous les prix';
  }

  getSortLabel(): string {
    const labels: Record<string, string> = {
      recent: 'Plus recents',
      'price-asc': 'Prix croissant',
      'price-desc': 'Prix decroissant',
      popular: 'Les plus populaires',
    };
    return labels[this.sortBy] || 'Trier par';
  }

  closeDropdowns(): void {
    this.showCategoryDropdown = false;
    this.showPriceDropdown = false;
    this.showSortDropdown = false;
  }

  loadMore(): void {
    this.isLoadingMore = true;
    setTimeout(() => {
      this.servicesLimit += 6;
      this.updateDisplayedServices();
      this.isLoadingMore = false;
    }, 500);
  }

  toggleWishlist(service: ServiceItem): void {
    service.isWishlisted = !service.isWishlisted;
  }

  openServiceDetails(service: ServiceItem): void {
    this.selectedService = service;
    this.serviceModalError = '';
  }

  closeServiceDetails(): void {
    this.selectedService = null;
    this.serviceModalError = '';
  }

  startConversation(service: ServiceItem): void {
    if (!service.sellerId || this.isStartingConversation) {
      return;
    }

    this.isStartingConversation = true;
    this.serviceModalError = '';

    this.messagesService.createConversation(service.sellerId).subscribe({
      next: ({ conversation }) => {
        this.closeServiceDetails();
        void this.router.navigate(['/messages', conversation.id]);
      },
      error: (error) => {
        this.serviceModalError = error?.error?.message || 'Impossible de demarrer la conversation.';
        this.isStartingConversation = false;
      },
      complete: () => {
        this.isStartingConversation = false;
      },
    });
  }

  openFreelancerProfile(freelancerId: string, event?: Event): void {
    event?.stopPropagation();
    if (!freelancerId) {
      return;
    }

    void this.router.navigate(['/freelancer-profile', freelancerId]);
  }

  getSellerInitials(fullName: string): string {
    return fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'FR';
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'Developpement Web': 'globe-outline',
      'Developpement Mobile': 'phone-portrait-outline',
      'Design UI/UX': 'color-palette-outline',
      Marketing: 'megaphone-outline',
      Redaction: 'create-outline',
      Data: 'analytics-outline',
      Autres: 'cube-outline',
    };
    return icons[category] || 'cube-outline';
  }

  onScroll(event: any): void {
    this.isScrolled = event.detail.scrollTop > 50;
  }

  isBottomNavItemActive(item: { route: string; activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/signin', { replaceUrl: true });
  }

  private updateProfileRoute(): void {
    const currentUser = this.auth.currentUserSnapshot();
    this.bottomNavItems[this.bottomNavItems.length - 1].route =
      currentUser?.role === 'freelancer' && currentUser.id
        ? `/freelancer-profile/${currentUser.id}`
        : '/client-profile';
  }

  private mapGig(gig: GigDto): ServiceItem {
    return {
      id: gig.id,
      title: gig.title,
      description: gig.description,
      price: Number(gig.price) || 0,
      category: gig.category || gig.categories?.[0] || 'Autres',
      tags: gig.tags || [],
      rating: Number(gig.rating) || 0,
      reviewsCount: Number(gig.reviewsCount) || 0,
      sellerId: gig.sellerId,
      sellerName: gig.sellerName || 'Freelancer inconnu',
      sellerAvatar: gig.sellerAvatar || '',
      image: gig.image || `https://picsum.photos/seed/gig-${gig.id}/640/480`,
      isNew: !!gig.isNew,
      isPopular: !!gig.isPopular,
      isWishlisted: false,
      status: gig.status || 'approved',
      deliveryTime: gig.deliveryTime || 'A definir',
      createdAt: gig.createdAt ? new Date(gig.createdAt) : new Date(0),
      updatedAt: gig.updatedAt ? new Date(gig.updatedAt) : new Date(0),
    };
  }

  private syncCategories(): void {
    const counts = new Map<string, number>();

    for (const service of this.services) {
      const categoryName = service.category || 'Autres';
      counts.set(categoryName, (counts.get(categoryName) || 0) + 1);
    }

    const sortedCategories = [...counts.entries()].sort(
      (left, right) => right[1] - left[1] || left[0].localeCompare(right[0])
    );

    this.categories = sortedCategories.map(([name, count], index) => ({
      id: index + 1,
      name,
      count,
      icon: this.getCategoryIcon(name),
    }));

    this.quickCategories = [
      { id: 'all', name: 'Tous', icon: 'apps-outline' },
      ...sortedCategories.slice(0, 4).map(([name]) => ({
        id: name,
        name,
        icon: this.getCategoryIcon(name),
      })),
    ];

    if (this.selectedCategory && !counts.has(this.selectedCategory)) {
      this.selectedCategory = '';
    }

    if (this.selectedQuickCategory !== 'all' && !counts.has(this.selectedQuickCategory)) {
      this.selectedQuickCategory = 'all';
    }
  }

  private updateDisplayedServices(): void {
    this.displayedServices = this.filteredServices.slice(0, this.servicesLimit);
    this.hasMoreServices = this.filteredServices.length > this.servicesLimit;
  }
}

interface ServiceItem {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  tags: string[];
  rating: number;
  reviewsCount: number;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  image: string;
  isNew: boolean;
  isPopular: boolean;
  isWishlisted: boolean;
  status: string;
  deliveryTime: string;
  createdAt: Date;
  updatedAt: Date;
}

interface Category {
  id: number;
  name: string;
  count: number;
  icon: string;
}

interface QuickCategory {
  id: string;
  name: string;
  icon: string;
}
