import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-store',
  templateUrl: './store.page.html',
  styleUrls: ['./store.page.scss'],
  standalone: false,
})
export class StorePage {
  isScrolled = false;
  showFilters = false;
  isLoading = false;
  totalProducts = 156;
  totalFreelancers = 89;
  
  selectedCategory = '';
  selectedPriceRange = '';
  sortBy = 'recent';
  selectedQuickCategory = 'all';
  searchQuery = '';
  
  // Pour les dropdowns modernes
  showCategoryDropdown = false;
  showPriceDropdown = false;
  showSortDropdown = false;
  
  products: Product[] = [];
  filteredProducts: Product[] = [];
  displayedProducts: Product[] = [];
  productsLimit = 9;
  hasMoreProducts = true;

  categories: Category[] = [
    { id: 1, name: 'Starter Kits', count: 45, icon: 'rocket-outline' },
    { id: 2, name: 'Modèles IA', count: 32, icon: 'brain-outline' },
    { id: 3, name: 'Code Source', count: 56, icon: 'code-slash-outline' },
    { id: 4, name: 'Templates', count: 38, icon: 'document-text-outline' },
    { id: 5, name: 'Plugins', count: 24, icon: 'extension-puzzle-outline' }
  ];

  quickCategories = [
    { id: 'all', name: 'Tous', icon: 'apps-outline' },
    { id: 'starter', name: 'Starter Kits', icon: 'rocket-outline' },
    { id: 'ai', name: 'Modèles IA', icon: 'brain-outline' },
    { id: 'code', name: 'Code Source', icon: 'code-slash-outline' },
    { id: 'templates', name: 'Templates', icon: 'document-text-outline' }
  ];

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
    { label: 'Profil', icon: 'person-outline', route: '/freelancer-profile/1', activePrefixes: ['/freelancer-profile'] },
  ];

  constructor(private router: Router, private auth: AuthService) {
    this.loadProducts();
  }

  loadProducts() {
    // Simuler des données produits
    this.products = [
      {
        id: 1,
        title: 'Starter Kit React + Node.js',
        description: 'Un kit complet pour démarrer vos projets full-stack avec authentification, API REST et base de données.',
        price: 49,
        category: 'Starter Kits',
        tags: ['React', 'Node.js', 'MongoDB', 'JWT'],
        rating: 4.8,
        reviewsCount: 124,
        sellerId: 1,
        sellerName: 'Helena Martin',
        sellerAvatar: 'https://i.pravatar.cc/150?img=11',
        image: 'https://picsum.photos/400/300?random=1',
        isNew: true,
        isPopular: false,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 2,
        title: 'Modèle IA - Assistant ChatGPT',
        description: 'Un modèle d\'IA conversationnelle personnalisable pour votre entreprise.',
        price: 89,
        category: 'Modèles IA',
        tags: ['IA', 'ChatGPT', 'NLP', 'Python'],
        rating: 4.9,
        reviewsCount: 87,
        sellerId: 2,
        sellerName: 'Omar Ben Ali',
        sellerAvatar: 'https://i.pravatar.cc/150?img=20',
        image: 'https://picsum.photos/400/300?random=2',
        isNew: true,
        isPopular: true,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 3,
        title: 'Template E-commerce complet',
        description: 'Template HTML/CSS moderne pour boutique en ligne avec panier et checkout.',
        price: 29,
        category: 'Templates',
        tags: ['HTML5', 'CSS3', 'JavaScript', 'Responsive'],
        rating: 4.7,
        reviewsCount: 203,
        sellerId: 3,
        sellerName: 'Sophie Laurent',
        sellerAvatar: 'https://i.pravatar.cc/150?img=32',
        image: 'https://picsum.photos/400/300?random=3',
        isNew: false,
        isPopular: true,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 4,
        title: 'API REST pour CRM',
        description: 'API REST complète pour système de gestion de relation client.',
        price: 59,
        category: 'Code Source',
        tags: ['Node.js', 'Express', 'PostgreSQL', 'REST API'],
        rating: 4.6,
        reviewsCount: 45,
        sellerId: 4,
        sellerName: 'Karim Tazi',
        sellerAvatar: 'https://i.pravatar.cc/150?img=45',
        image: 'https://picsum.photos/400/300?random=4',
        isNew: false,
        isPopular: false,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 5,
        title: 'Plugin WordPress SEO',
        description: 'Plugin d\'optimisation SEO pour WordPress avec analyse de contenu.',
        price: 39,
        category: 'Plugins',
        tags: ['WordPress', 'PHP', 'SEO', 'Plugin'],
        rating: 4.8,
        reviewsCount: 167,
        sellerId: 5,
        sellerName: 'Nadia Rami',
        sellerAvatar: 'https://i.pravatar.cc/150?img=52',
        image: 'https://picsum.photos/400/300?random=5',
        isNew: true,
        isPopular: false,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 6,
        title: 'Starter Kit Ionic + Firebase',
        description: 'Application mobile complète avec authentification et base de données temps réel.',
        price: 69,
        category: 'Starter Kits',
        tags: ['Ionic', 'Angular', 'Firebase', 'Mobile'],
        rating: 4.9,
        reviewsCount: 98,
        sellerId: 1,
        sellerName: 'Helena Martin',
        sellerAvatar: 'https://i.pravatar.cc/150?img=11',
        image: 'https://picsum.photos/400/300?random=6',
        isNew: true,
        isPopular: true,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 7,
        title: 'Dashboard Admin Angular',
        description: 'Dashboard administratif complet avec graphiques et tables de données.',
        price: 79,
        category: 'Templates',
        tags: ['Angular', 'Material', 'Chart.js', 'Admin'],
        rating: 4.7,
        reviewsCount: 156,
        sellerId: 1,
        sellerName: 'Helena Martin',
        sellerAvatar: 'https://i.pravatar.cc/150?img=11',
        image: 'https://picsum.photos/400/300?random=7',
        isNew: false,
        isPopular: false,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 8,
        title: 'Modèle IA - Classification d\'images',
        description: 'Modèle de deep learning pour la classification d\'images avec TensorFlow.',
        price: 99,
        category: 'Modèles IA',
        tags: ['TensorFlow', 'Python', 'CNN', 'Deep Learning'],
        rating: 4.9,
        reviewsCount: 67,
        sellerId: 2,
        sellerName: 'Omar Ben Ali',
        sellerAvatar: 'https://i.pravatar.cc/150?img=20',
        image: 'https://picsum.photos/400/300?random=8',
        isNew: true,
        isPopular: false,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 9,
        title: 'Boilerplate Next.js + TypeScript',
        description: 'Boilerplate prêt à l\'emploi avec Next.js, TypeScript et Tailwind CSS.',
        price: 45,
        category: 'Starter Kits',
        tags: ['Next.js', 'TypeScript', 'Tailwind', 'React'],
        rating: 4.8,
        reviewsCount: 112,
        sellerId: 3,
        sellerName: 'Sophie Laurent',
        sellerAvatar: 'https://i.pravatar.cc/150?img=32',
        image: 'https://picsum.photos/400/300?random=9',
        isNew: true,
        isPopular: false,
        isWishlisted: false,
        status: 'published',
        downloadUrl: '',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];
    
    this.filteredProducts = [...this.products];
    this.updateDisplayedProducts();
  }

  updateDisplayedProducts() {
    this.displayedProducts = this.filteredProducts.slice(0, this.productsLimit);
    this.hasMoreProducts = this.filteredProducts.length > this.productsLimit;
  }

  onSearch(event: any) {
    this.searchQuery = event.detail.value;
    this.applyFilters();
  }

  applyFilters() {
    let filtered = [...this.products];
    
    // Filtre par recherche
    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(p => 
        p.title.toLowerCase().includes(query) || 
        p.description.toLowerCase().includes(query) ||
        p.tags.some(tag => tag.toLowerCase().includes(query))
      );
    }
    
    // Filtre par catégorie
    if (this.selectedCategory) {
      filtered = filtered.filter(p => p.category === this.selectedCategory);
    }
    
    // Filtre par catégorie rapide
    if (this.selectedQuickCategory !== 'all' && !this.selectedCategory) {
      const categoryMap: Record<string, string> = {
        'starter': 'Starter Kits',
        'ai': 'Modèles IA',
        'code': 'Code Source',
        'templates': 'Templates'
      };
      filtered = filtered.filter(p => p.category === categoryMap[this.selectedQuickCategory]);
    }
    
    // Filtre par prix
    if (this.selectedPriceRange) {
      const [min, max] = this.selectedPriceRange.split('-');
      if (max === '100+') {
        filtered = filtered.filter(p => p.price >= 100);
      } else {
        filtered = filtered.filter(p => p.price >= parseInt(min) && p.price <= parseInt(max));
      }
    }
    
    // Tri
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
        filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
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

  // Méthodes pour les dropdowns modernes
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

  getPriceLabel(): string {
    const labels: Record<string, string> = {
      '': 'Tous les prix',
      '0-20': 'Moins de 20€',
      '20-50': '20€ - 50€',
      '50-100': '50€ - 100€',
      '100+': '100€ et plus'
    };
    return labels[this.selectedPriceRange] || 'Tous les prix';
  }

  getSortLabel(): string {
    const labels: Record<string, string> = {
      'recent': 'Plus récents',
      'price-asc': 'Prix croissant',
      'price-desc': 'Prix décroissant',
      'popular': 'Les plus populaires'
    };
    return labels[this.sortBy] || 'Trier par';
  }

  closeDropdowns() {
    this.showCategoryDropdown = false;
    this.showPriceDropdown = false;
    this.showSortDropdown = false;
  }

  loadMore() {
    this.isLoading = true;
    setTimeout(() => {
      this.productsLimit += 6;
      this.updateDisplayedProducts();
      this.isLoading = false;
    }, 500);
  }

  toggleWishlist(product: Product) {
    product.isWishlisted = !product.isWishlisted;
    console.log('Wishlist toggled for product:', product.id);
  }

  purchaseProduct(product: Product) {
    console.log('Purchase product:', product.id);
    // Rediriger vers la page de paiement
    this.router.navigate(['/checkout', product.id]);
  }

  viewProductDetails(product: Product) {
    this.router.navigate(['/product', product.id]);
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'Starter Kits': 'rocket-outline',
      'Modèles IA': 'brain-outline',
      'Code Source': 'code-slash-outline',
      'Templates': 'document-text-outline',
      'Plugins': 'extension-puzzle-outline'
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

// Interfaces
interface Product {
  id: number;
  title: string;
  description: string;
  price: number;
  category: string;
  tags: string[];
  rating: number;
  reviewsCount: number;
  sellerId: number;
  sellerName: string;
  sellerAvatar: string;
  image: string;
  isNew: boolean;
  isPopular: boolean;
  isWishlisted: boolean;
  status: string;
  downloadUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

interface Category {
  id: number;
  name: string;
  count: number;
  icon: string;
}