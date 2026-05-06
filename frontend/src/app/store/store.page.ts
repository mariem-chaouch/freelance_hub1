import { Component, HostListener, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ProductsService, StoreProductDto } from '../services/products.service';

@Component({
  selector: 'app-store',
  templateUrl: './store.page.html',
  styleUrls: ['./store.page.scss'],
  standalone: false,
})
export class StorePage implements OnInit {
  isScrolled = false;
  showFilters = false;
  isFetchingProducts = false;
  isLoadingMore = false;
  loadError = '';
  totalProducts = 0;
  totalFreelancers = 0;

  selectedCategory = '';
  selectedPriceRange = '';
  sortBy = 'recent';
  selectedQuickCategory = 'all';
  searchQuery = '';

  showCategoryDropdown = false;
  showPriceDropdown = false;
  showSortDropdown = false;

  products: Product[] = [];
  filteredProducts: Product[] = [];
  displayedProducts: Product[] = [];
  productsLimit = 9;
  hasMoreProducts = false;
  selectedProduct: Product | null = null;
  showAddProductModal = false;
  isSubmittingProduct = false;
  productFormError = '';
  productForm: ProductForm = {
    title: '',
    description: '',
    version: '1.0',
    license: 'Standard',
    price: null,
    categories: '',
    tags: '',
    fileUrl: '',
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
    private router: Router,
    private auth: AuthService,
    private productsService: ProductsService
  ) {}

  ngOnInit(): void {
    void this.auth.init().then(() => {
      this.updateProfileRoute();
      this.loadProducts();
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.custom-select-modern')) {
      this.closeDropdowns();
    }
  }

  navigateTo(route: string): void {
    void this.router.navigateByUrl(route);
  }

  loadProducts() {
    this.isFetchingProducts = true;
    this.loadError = '';

    this.productsService.getProducts().subscribe({
      next: ({ products }) => {
        this.products = products.map((product) => this.mapProduct(product));
        this.totalProducts = this.products.length;
        this.totalFreelancers = new Set(
          this.products.map((product) => product.sellerId).filter((sellerId) => !!sellerId)
        ).size;
        this.syncCategories();
        this.applyFilters();
      },
      error: (error) => {
        console.error('Failed to load store products:', error);
        this.products = [];
        this.filteredProducts = [];
        this.displayedProducts = [];
        this.categories = [];
        this.quickCategories = [{ id: 'all', name: 'Tous', icon: 'apps-outline' }];
        this.hasMoreProducts = false;
        this.totalProducts = 0;
        this.totalFreelancers = 0;
        this.loadError = 'Impossible de charger les produits pour le moment.';
        this.isFetchingProducts = false;
      },
      complete: () => {
        this.isFetchingProducts = false;
      },
    });
  }

  private updateProfileRoute(): void {
    const currentUser = this.auth.currentUserSnapshot();
    this.bottomNavItems[this.bottomNavItems.length - 1].route =
      currentUser?.role === 'freelancer' && currentUser.id
        ? `/freelancer-profile/${currentUser.id}`
        : '/client-profile';
  }

  private mapProduct(product: StoreProductDto): Product {
    return {
      id: product.id,
      title: product.title,
      description: product.description,
      version: product.version || '',
      license: product.license || '',
      price: Number(product.price) || 0,
      category: product.category || product.categories?.[0] || 'Autres',
      tags: product.tags || [],
      rating: Number(product.rating) || 0,
      reviewsCount: Number(product.reviewsCount) || 0,
      purchasesCount: Number(product.purchasesCount) || 0,
      sellerId: product.sellerId,
      sellerName: product.sellerName || 'Freelancer inconnu',
      sellerAvatar: product.sellerAvatar || '',
      image: product.image || `https://picsum.photos/seed/product-${product.id}/640/480`,
      isNew: !!product.isNew,
      isPopular: !!product.isPopular,
      isWishlisted: false,
      status: product.status || 'approved',
      downloadUrl: product.downloadUrl || '',
      isPurchased: !!product.isPurchased,
      purchaseId: product.purchaseId || null,
      userDownloadUrl: product.userDownloadUrl || '',
      createdAt: product.createdAt ? new Date(product.createdAt) : new Date(0),
      updatedAt: product.updatedAt ? new Date(product.updatedAt) : new Date(0),
    };
  }

  private syncCategories() {
    const counts = new Map<string, number>();

    for (const product of this.products) {
      const categoryName = product.category || 'Autres';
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

  updateDisplayedProducts() {
    this.displayedProducts = this.filteredProducts.slice(0, this.productsLimit);
    this.hasMoreProducts = this.filteredProducts.length > this.productsLimit;
  }

  onSearch(event: any) {
    this.searchQuery = event.detail.value || '';
    this.applyFilters();
  }

  applyFilters() {
    let filtered = [...this.products];

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter((product) =>
        product.title.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        product.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    if (this.selectedCategory) {
      filtered = filtered.filter((product) => product.category === this.selectedCategory);
    }

    if (this.selectedQuickCategory !== 'all' && !this.selectedCategory) {
      filtered = filtered.filter((product) => product.category === this.selectedQuickCategory);
    }

    if (this.selectedPriceRange) {
      if (this.selectedPriceRange === '100+') {
        filtered = filtered.filter((product) => product.price >= 100);
      } else {
        const [min, max] = this.selectedPriceRange.split('-');
        filtered = filtered.filter(
          (product) => product.price >= parseInt(min, 10) && product.price <= parseInt(max, 10)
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
        filtered.sort((a, b) => b.reviewsCount - a.reviewsCount);
        break;
      case 'recent':
      default:
        filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        break;
    }

    this.filteredProducts = filtered;
    this.productsLimit = 9;
    this.updateDisplayedProducts();
  }

  resetFilters() {
    this.selectedCategory = '';
    this.selectedPriceRange = '';
    this.sortBy = 'recent';
    this.selectedQuickCategory = 'all';
    this.searchQuery = '';
    this.closeDropdowns();
    this.applyFilters();
  }

  toggleFilters() {
    this.showFilters = !this.showFilters;
  }

  selectQuickCategory(categoryId: string) {
    this.selectedQuickCategory = categoryId;
    if (categoryId !== 'all') {
      this.selectedCategory = '';
    }
    this.applyFilters();
  }

  toggleCategoryDropdown() {
    this.showCategoryDropdown = !this.showCategoryDropdown;
    this.showPriceDropdown = false;
    this.showSortDropdown = false;
  }

  togglePriceDropdown() {
    this.showPriceDropdown = !this.showPriceDropdown;
    this.showCategoryDropdown = false;
    this.showSortDropdown = false;
  }

  toggleSortDropdown() {
    this.showSortDropdown = !this.showSortDropdown;
    this.showCategoryDropdown = false;
    this.showPriceDropdown = false;
  }

  selectCategory(category: string) {
    this.selectedCategory = category;
    this.showCategoryDropdown = false;
    this.applyFilters();
  }

  selectPriceRange(priceRange: string) {
    this.selectedPriceRange = priceRange;
    this.showPriceDropdown = false;
    this.applyFilters();
  }

  selectSort(sort: string) {
    this.sortBy = sort;
    this.showSortDropdown = false;
    this.applyFilters();
  }

  removeFilter(type: ActiveFilterType) {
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

  closeDropdowns() {
    this.showCategoryDropdown = false;
    this.showPriceDropdown = false;
    this.showSortDropdown = false;
  }

  loadMore() {
    this.isLoadingMore = true;
    setTimeout(() => {
      this.productsLimit += 6;
      this.updateDisplayedProducts();
      this.isLoadingMore = false;
    }, 500);
  }

  toggleWishlist(product: Product) {
    product.isWishlisted = !product.isWishlisted;
  }

  purchaseProduct(product: Product) {
    this.closeProductDetails();
    void this.router.navigate(['/checkout', product.id]);
  }

  openProductDetails(product: Product) {
    this.selectedProduct = product;
  }

  openFreelancerProfile(freelancerId: string, event?: Event) {
    event?.stopPropagation();
    if (!freelancerId) {
      return;
    }

    void this.router.navigate(['/freelancer-profile', freelancerId]);
  }

  get canViewMyProducts(): boolean {
    return this.auth.currentUserSnapshot()?.role === 'freelancer';
  }

  openAddProductModal(): void {
    this.productFormError = '';
    this.showAddProductModal = true;
    this.productForm = {
      title: '',
      description: '',
      version: '1.0',
      license: 'Standard',
      price: null,
      categories: '',
      tags: '',
      fileUrl: '',
    };
  }

  closeAddProductModal(): void {
    this.showAddProductModal = false;
    this.productFormError = '';
  }

  submitNewProduct(): void {
    if (this.isSubmittingProduct) {
      return;
    }

    if (!this.productForm.title.trim() || !this.productForm.description.trim()) {
      this.productFormError = 'Le titre et la description sont obligatoires.';
      return;
    }

    if (this.productForm.price === null || Number.isNaN(this.productForm.price) || this.productForm.price < 0) {
      this.productFormError = 'Le prix doit être un nombre valide supérieur ou égal à 0.';
      return;
    }

    if (!this.productForm.categories.trim()) {
      this.productFormError = 'Au moins une catégorie est requise.';
      return;
    }

    if (!this.productForm.fileUrl.trim()) {
      this.productFormError = 'L’URL du fichier ou de la ressource est requise.';
      return;
    }

    this.productFormError = '';
    this.isSubmittingProduct = true;

    const payload = {
      title: this.productForm.title.trim(),
      description: this.productForm.description.trim(),
      version: this.productForm.version.trim() || '1.0',
      license: this.productForm.license.trim() || 'Standard',
      price: Number(this.productForm.price),
      categories: this.productForm.categories.split(/[,;\n]+/).map((value) => value.trim()).filter(Boolean),
      tags: this.productForm.tags.split(/[,;\n]+/).map((value) => value.trim()).filter(Boolean),
      fileUrl: this.productForm.fileUrl.trim(),
    };

    this.productsService.createMyProduct(payload).subscribe({
      next: ({ product }) => {
        const newProduct = this.mapProduct(product);
        this.products.unshift(newProduct);
        this.applyFilters();
        this.closeAddProductModal();
      },
      error: (error) => {
        console.error('Failed to create product:', error);
        this.productFormError = error?.error?.message || 'Impossible de créer le produit.';
      },
      complete: () => {
        this.isSubmittingProduct = false;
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

  closeProductDetails(): void {
    this.selectedProduct = null;
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'Starter Kits': 'rocket-outline',
      'Modeles IA': 'brain-outline',
      'Code Source': 'code-slash-outline',
      Templates: 'document-text-outline',
      Plugins: 'extension-puzzle-outline',
      'Developpement Web': 'globe-outline',
      'Developpement Mobile': 'phone-portrait-outline',
      'Design UI/UX': 'color-palette-outline',
      Autres: 'cube-outline',
    };
    return icons[category] || 'cube-outline';
  }

  onScroll(event: any) {
    this.isScrolled = event.detail.scrollTop > 50;
  }

  isBottomNavItemActive(item: { route: string; activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  async logout() {
    await this.auth.logout();
    await this.router.navigateByUrl('/signin', { replaceUrl: true });
  }
}

interface Product {
  id: string;
  title: string;
  description: string;
  version: string;
  license: string;
  price: number;
  category: string;
  tags: string[];
  rating: number;
  reviewsCount: number;
  purchasesCount: number;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  image: string;
  isNew: boolean;
  isPopular: boolean;
  isWishlisted: boolean;
  status: string;
  downloadUrl: string;
  isPurchased: boolean;
  purchaseId: string | null;
  userDownloadUrl: string;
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

interface ProductForm {
  title: string;
  description: string;
  version: string;
  license: string;
  price: number | null;
  categories: string;
  tags: string;
  fileUrl: string;
}

type ActiveFilterType = 'search' | 'category' | 'price' | 'sort';
