import { Component, HostListener, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { FreelancersService } from '../services/freelancers.service';
import { GigDto, GigsService } from '../services/gigs.service';
import { MessagesService } from '../messages/messages.service';

type GigEditForm = {
  title: string;
  description: string;
  price: string;
  tagsText: string;
  categoriesText: string;
};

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
  currentUserId = '';
  currentUserRole = '';
  showOnlyMyServices = false;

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
  isSavingService = false;
  serviceModalError = '';
  serviceEditSuccess = '';
  editingServiceId = '';
  editServiceForm: GigEditForm = {
    title: '',
    description: '',
    price: '',
    tagsText: '',
    categoriesText: '',
  };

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
    private route: ActivatedRoute,
    private router: Router,
    private auth: AuthService,
    private freelancersService: FreelancersService,
    private gigsService: GigsService,
    private messagesService: MessagesService
  ) {}

  ngOnInit(): void {
    void this.auth.init().then(() => {
      this.updateProfileRoute();
      this.syncCurrentUser();
      this.loadServices();
    });

    this.route.queryParamMap.subscribe(() => {
      this.syncCurrentUser();
      this.syncViewModeFromQuery();
      this.applyFilters();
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

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.custom-select-modern')) {
      this.closeDropdowns();
    }
  }

  applyFilters(): void {
    let filtered = [...this.services];

    if (this.showOnlyMyServices && this.currentUserId) {
      filtered = filtered.filter((service) => service.sellerId === this.currentUserId);
    }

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

  onScopeChange(event: CustomEvent): void {
    const shouldShowMine = event.detail.value === 'mine';
    if (shouldShowMine !== this.showOnlyMyServices) {
      this.toggleMyServicesView();
    }
  }

  toggleMyServicesView(): void {
    if (!this.canViewMyServices) {
      return;
    }

    this.showOnlyMyServices = !this.showOnlyMyServices;
    this.applyFilters();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mine: this.showOnlyMyServices ? '1' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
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

  removeFilter(type: ActiveFilterType): void {
    switch (type) {
      case 'search':
        this.searchQuery = '';
        break;
      case 'category':
        this.selectedCategory = '';
        this.selectedQuickCategory = 'all';
        break;
      case 'price':
        this.selectedPriceRange = '';
        break;
      case 'sort':
        this.sortBy = 'recent';
        break;
    }

    this.applyFilters();
  }

  getPriceLabel(): string {
    const labels: Record<string, string> = {
      '': 'Tous les prix',
      '0-20': 'Moins de 20 TND',
      '20-50': '20 TND - 50 TND',
      '50-100': '50 TND - 100 TND',
      '100+': '100 TND et plus',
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
    this.serviceEditSuccess = '';
    this.editingServiceId = '';
  }

  closeServiceDetails(): void {
    this.selectedService = null;
    this.serviceModalError = '';
    this.serviceEditSuccess = '';
    this.editingServiceId = '';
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

  isOwnService(service: ServiceItem | null): boolean {
    return !!service?.sellerId && service.sellerId === this.currentUserId;
  }

  startEditService(service: ServiceItem, event?: Event): void {
    event?.stopPropagation();
    this.selectedService = service;
    this.editingServiceId = service.id;
    this.serviceModalError = '';
    this.serviceEditSuccess = '';
    this.editServiceForm = {
      title: service.title,
      description: service.description,
      price: `${service.price}`,
      tagsText: service.tags.join(', '),
      categoriesText: service.category ? service.category : '',
    };
  }

  openAddServiceModal(): void {
    this.selectedService = {
      id: 'new',
      title: '',
      description: '',
      price: 0,
      category: 'Autres',
      tags: [],
      rating: 0,
      reviewsCount: 0,
      sellerId: this.currentUserId,
      sellerName: this.auth.currentUserSnapshot()?.full_name || 'Freelancer',
      sellerAvatar: '',
      image: `https://picsum.photos/seed/new-service/640/480`,
      isNew: true,
      isPopular: false,
      isWishlisted: false,
      status: 'pending',
      deliveryTime: 'A definir',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.editingServiceId = 'new';
    this.serviceModalError = '';
    this.serviceEditSuccess = '';
    this.editServiceForm = {
      title: '',
      description: '',
      price: '',
      tagsText: '',
      categoriesText: '',
    };
  }

  cancelEditService(): void {
    this.editingServiceId = '';
    this.serviceModalError = '';
    this.serviceEditSuccess = '';
  }

  saveServiceChanges(): void {
    const service = this.selectedService;
    if (!service || !this.isOwnService(service) || this.isSavingService) {
      return;
    }

    const price = Number(this.editServiceForm.price);
    if (!Number.isFinite(price)) {
      this.serviceModalError = 'Le prix doit etre un nombre valide.';
      return;
    }

    this.isSavingService = true;
    this.serviceModalError = '';
    this.serviceEditSuccess = '';

    const savePayload = {
      title: this.editServiceForm.title.trim(),
      description: this.editServiceForm.description.trim(),
      price,
      tags: this.parseList(this.editServiceForm.tagsText),
      categories: this.parseList(this.editServiceForm.categoriesText),
    };

    const request$ = this.editingServiceId === 'new'
      ? this.freelancersService.createMyGig(savePayload)
      : this.freelancersService.updateMyGig(service.id, savePayload);

    request$
      .pipe(finalize(() => (this.isSavingService = false)))
      .subscribe({
        next: ({ gig }) => {
          const updatedService: ServiceItem = {
            ...service,
            id: gig.id,
            title: gig.title,
            description: gig.description,
            price: Number(gig.price) || 0,
            category: gig.category || gig.categories?.[0] || service.category,
            tags: gig.tags || [],
            status: gig.status || service.status,
            createdAt: gig.createdAt ? new Date(gig.createdAt) : new Date(),
            updatedAt: gig.updatedAt ? new Date(gig.updatedAt) : new Date(),
          };

          if (this.editingServiceId === 'new') {
            this.services = [updatedService, ...this.services];
            this.totalServices = this.services.length;
          } else {
            this.services = this.services.map((item) => (item.id === updatedService.id ? updatedService : item));
          }

          this.selectedService = updatedService;
          this.serviceEditSuccess = this.editingServiceId === 'new'
            ? 'Service ajouté. Il est en attente de validation.'
            : 'Service mis a jour. Il repasse en attente de validation.';
          this.editingServiceId = '';
          this.applyFilters();
        },
        error: (error) => {
          this.serviceModalError = error?.error?.message || (this.editingServiceId === 'new'
            ? 'Impossible d ajouter ce service.'
            : 'Impossible de modifier ce service.');
        },
      });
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

  get canViewMyServices(): boolean {
    return this.currentUserRole === 'freelancer' && !!this.currentUserId;
  }

  get servicesHeading(): string {
    return this.showOnlyMyServices ? 'Mes services' : 'Explorer les services';
  }

  get servicesHeadingPrefix(): string {
    return this.showOnlyMyServices ? 'Mes' : 'Explorer les';
  }

  get servicesHeadingHighlight(): string {
    return 'services';
  }

  get servicesDescription(): string {
    return this.showOnlyMyServices
      ? 'Retrouvez ici uniquement les services publies par votre profil freelance.'
      : 'Parcourez les services, ajustez vos filtres et basculez rapidement vers vos propres gigs.';
  }

  get hasActiveFilters(): boolean {
    return !!(
      this.searchQuery.trim() ||
      this.selectedCategory ||
      this.selectedPriceRange ||
      this.selectedQuickCategory !== 'all' ||
      this.sortBy !== 'recent'
    );
  }

  get activeFilterTags(): Array<{ type: ActiveFilterType; label: string }> {
    const tags: Array<{ type: ActiveFilterType; label: string }> = [];

    if (this.searchQuery.trim()) {
      tags.push({ type: 'search', label: `Recherche: ${this.searchQuery.trim()}` });
    }

    if (this.selectedCategory) {
      tags.push({ type: 'category', label: `Categorie: ${this.selectedCategory}` });
    } else if (this.selectedQuickCategory !== 'all') {
      tags.push({ type: 'category', label: `Categorie: ${this.selectedQuickCategory}` });
    }

    if (this.selectedPriceRange) {
      tags.push({ type: 'price', label: `Prix: ${this.getPriceLabel()}` });
    }

    if (this.sortBy !== 'recent') {
      tags.push({ type: 'sort', label: `Tri: ${this.getSortLabel()}` });
    }

    return tags;
  }

  get activeFiltersCount(): number {
    return this.activeFilterTags.length;
  }

  private parseList(value: string): string[] {
    return value
      .split(/\n|,|;/)
      .map((item) => item.trim())
      .filter(Boolean);
  }



  private updateProfileRoute(): void {
    const currentUser = this.auth.currentUserSnapshot();
    this.bottomNavItems[this.bottomNavItems.length - 1].route =
      currentUser?.role === 'freelancer' && currentUser.id
        ? `/freelancer-profile/${currentUser.id}`
        : '/client-profile';
  }

  private syncCurrentUser(): void {
    const currentUser = this.auth.currentUserSnapshot();
    this.currentUserId = currentUser?.id || '';
    this.currentUserRole = currentUser?.role || '';
  }

  private syncViewModeFromQuery(): void {
    this.showOnlyMyServices = this.route.snapshot.queryParamMap.get('mine') === '1' && this.canViewMyServices;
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

type ActiveFilterType = 'search' | 'category' | 'price' | 'sort';
