import { Component } from '@angular/core';
import { finalize } from 'rxjs';
import { HomeCategoryDto, HomeDataService, HomeStatsDto } from '../services/home-data.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-welcome',
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss'],
  standalone: false,
})
export class WelcomePage {
  categories: WelcomeCategoryViewModel[] = [];
  stats: HomeStatsDto = {
    freelancers: 0,
    clients: 0,
    services: 0,
    products: 0,
  };
  isLoadingCategories = false;
  categoryErrorMessage = '';
  
  expandedBox: 'how-it-works' | 'services' | 'products' | null = null;

  readonly workflowSteps = [
    {
      number: '01',
      title: 'Decouvrez la plateforme',
      description: 'Parcourez les categories, les services et le store pour comprendre ce qui est disponible.',
    },
    {
      number: '02',
      title: 'Creez votre compte',
      description: 'Inscrivez-vous en tant que client ou freelance selon votre besoin.',
    },
    {
      number: '03',
      title: 'Publiez ou choisissez',
      description: 'Lancez un projet, trouvez un expert ou selectionnez un produit numerique adapte.',
    },
    {
      number: '04',
      title: 'Collaborez simplement',
      description: 'Echangez, avancez sur les livrables et suivez votre progression au meme endroit.',
    },
  ];

  constructor(
    private homeDataService: HomeDataService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  get quickStats() {
    return [
      {
        value: `${this.stats.freelancers}`,
        label: 'freelancers',
        detail: 'Profils extraits depuis la base',
        icon: 'people-outline',
      },
      {
        value: `${this.stats.clients}`,
        label: 'nos clients',
        detail: 'Comptes clients presents en base',
        icon: 'person-outline',
      },
      {
        value: `${this.stats.products}`,
        label: 'produits',
        detail: 'Produits disponibles dans la base',
        icon: 'bag-handle-outline',
      },
      {
        value: `${this.stats.services}`,
        label: 'services',
        detail: 'Services presents dans la base',
        icon: 'briefcase-outline',
      },
    ];
  }

  toggleBox(box: 'how-it-works' | 'services' | 'products'): void {
    if (this.expandedBox === box) {
      this.expandedBox = null;
    } else {
      this.expandedBox = box;
    }
  }

  redirectToLogin(event: Event): void {
    event.stopPropagation();
    this.router.navigate(['/login']);
  }

  retryLoadCategories(): void {
    this.loadCategories();
  }

  private loadCategories(): void {
    this.isLoadingCategories = true;
    this.categoryErrorMessage = '';

    this.homeDataService
      .getHomeData()
      .pipe(finalize(() => (this.isLoadingCategories = false)))
      .subscribe({
        next: ({ stats, categories }) => {
          this.stats = {
            freelancers: stats?.freelancers ?? 0,
            clients: stats?.clients ?? 0,
            services: stats?.services ?? 0,
            products: stats?.products ?? 0,
          };
          this.categories = categories.map((category) => this.mapCategory(category));
        },
        error: (error) => {
          console.error('Failed to load welcome categories:', error);
          this.stats = {
            freelancers: 0,
            clients: 0,
            services: 0,
            products: 0,
          };
          this.categories = [];
          this.categoryErrorMessage = 'Impossible de charger les statistiques et categories depuis la base de donnees.';
        },
      });
  }

  private mapCategory(category: HomeCategoryDto): WelcomeCategoryViewModel {
    return {
      id: category.id,
      name: category.name,
      description: category.description || 'Categorie active de la plateforme.',
      count: category.count,
      icon: this.getCategoryIcon(category.name),
    };
  }

  private getCategoryIcon(categoryName: string): string {
    const normalized = categoryName.toLowerCase();

    if (normalized.includes('web')) return 'globe-outline';
    if (normalized.includes('mobile')) return 'phone-portrait-outline';
    if (normalized.includes('design')) return 'color-palette-outline';
    if (normalized.includes('marketing')) return 'megaphone-outline';
    if (normalized.includes('photo') || normalized.includes('video')) return 'camera-outline';

    return 'layers-outline';
  }
}

interface WelcomeCategoryViewModel {
  id: string;
  name: string;
  description: string;
  count: number;
  icon: string;
}
