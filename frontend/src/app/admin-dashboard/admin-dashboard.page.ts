
import { Component, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AlertController, ToastController } from '@ionic/angular';
import { AuthService } from '../services/auth.service';
import { AdminClientDto, AdminDashboardResponse, AdminDealDto, AdminService } from '../services/admin.service';

interface AdminOverviewStatCard {
  label: string;
  value: string;
  delta: string;
  tone: 'neutral' | 'positive' | 'warning';
  icon: string;
}

interface AdminOverviewQuickAction {
  label: string;
  icon: string;
  section: string;
  badge?: number;
}

interface AdminOverviewTransaction {
  title: string;
  subtitle: string;
  amount: string;
  positive: boolean;
}

interface AdminOverviewProject {
  title: string;
  subtitle: string;
  amount: string;
  status: string;
  statusTone: string;
}

interface AdminOverviewFreelancer {
  name: string;
  specialty: string;
  score: string;
  projects: string;
}

interface AdminOverviewActivityGroup {
  label: string;
  projects: number;
  offers: number;
  services: number;
}

interface AdminStatusFilterOption {
  value: string;
  label: string;
  count: number;
}

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.page.html',
  styleUrls: ['./admin-dashboard.page.scss'],
  standalone: false,
})
export class AdminDashboardPage {
  readonly sections = ['overview', 'freelancers', 'clients', 'gigs', 'products', 'deals', 'reports', 'taxonomy'];
  readonly statusFilters = ['all', 'draft', 'pending', 'approved', 'rejected', 'open', 'reviewing', 'resolved', 'dismissed', 'pending_admin_review'];
  readonly statusFiltersBySection: Record<string, string[]> = {
    freelancers: ['all', 'draft', 'pending', 'approved', 'rejected'],
    clients: ['all', 'active', 'blocked'],
    gigs: ['all', 'draft', 'pending', 'approved', 'rejected'],
    products: ['all', 'draft', 'pending', 'approved', 'rejected'],
    deals: ['all', 'pending_admin_review', 'approved', 'rejected'],
    reports: ['all', 'open', 'reviewing', 'resolved', 'dismissed'],
  };
  readonly reviewShortcutStatusBySection: Record<string, string> = {
    freelancers: 'pending',
    gigs: 'pending',
    products: 'pending',
    deals: 'pending_admin_review',
    reports: 'open',
  };
  readonly pageSize = 8;
  readonly searchInputId = 'admin-dashboard-search';
  readonly activityLabels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  readonly desktopSidebarBreakpoint = 1180;
  readonly selectedSectionStorageKey = 'admin-dashboard:selected-section';
  selectedSection = 'overview';
  isNavSidebarOpen = false;
  isDesktopViewport = false;
  isLoading = false;
  isSaving = false;
  errorMessage = '';
  successMessage = '';
  dashboard: AdminDashboardResponse | null = null;
  categoryName = '';
  categoryDescription = '';
  editingCategoryId = '';
  tagSource = '';
  tagTarget = '';
  reportNoteById: Record<string, string> = {};
  liveSearchQuery = '';
  searchQuery = '';
  selectedStatusFilter = 'all';
  overviewStatCards: AdminOverviewStatCard[] = [];
  overviewQuickActions: AdminOverviewQuickAction[] = [];
  recentTransactions: AdminOverviewTransaction[] = [];
  recentProjects: AdminOverviewProject[] = [];
  spotlightFreelancers: AdminOverviewFreelancer[] = [];
  activityGroups: AdminOverviewActivityGroup[] = [];
  revenueTotalLabel = '0 TND';
  revenueDeltaLabel = '+0.0%';
  revenueDeltaPositive = true;
  sortBySection: Record<string, { key: string; direction: 'asc' | 'desc' }> = {
    freelancers: { key: 'fullName', direction: 'asc' },
    clients: { key: 'fullName', direction: 'asc' },
    gigs: { key: 'title', direction: 'asc' },
    products: { key: 'title', direction: 'asc' },
    deals: { key: 'updatedAt', direction: 'desc' },
    reports: { key: 'createdAt', direction: 'desc' },
  };
  pageBySection: Record<string, number> = {
    freelancers: 1,
    clients: 1,
    gigs: 1,
    products: 1,
    deals: 1,
    reports: 1,
  };

  constructor(
    private adminService: AdminService,
    private authService: AuthService,
    private router: Router,
    private alertController: AlertController,
    private toastController: ToastController
  ) {}

  ionViewWillEnter(): void {
    this.syncResponsiveState(true);
    this.restoreSelectedSection();
    void this.authService.init().then(() => {
      if (this.authService.currentUserSnapshot()?.role !== 'admin') {
        void this.router.navigateByUrl('/home', { replaceUrl: true });
        return;
      }
      this.loadDashboard();
    });
  }

  get stats() { return this.dashboard?.stats; }
  get freelancers() { return this.dashboard?.freelancers || []; }
  get clients(): AdminClientDto[] { return this.dashboard?.clients || []; }
  get gigs() { return this.dashboard?.gigs || []; }
  get products() { return this.dashboard?.products || []; }
  get categories() { return this.dashboard?.categories || []; }
  get tags() { return this.dashboard?.tags || []; }
  get reports() { return this.dashboard?.reports || []; }
  get deals(): AdminDealDto[] { return this.dashboard?.deals || []; }
  get filteredFreelancers() { return this.sortItems(this.freelancers.filter((i) => this.matchesSearch([i.fullName, i.email, i.bio, ...(i.skills || [])]) && this.matchesStatus(i.validationStatus)), 'freelancers'); }
  get filteredClients() { return this.sortItems(this.clients.filter((i) => this.matchesSearch([i.fullName, i.email]) && this.matchesStatus(i.accountStatus)), 'clients'); }
  get filteredGigs() { return this.sortItems(this.gigs.filter((i) => this.matchesSearch([i.title, i.description, i.freelancerName, ...(i.categories || []), ...(i.tags || [])]) && this.matchesStatus(i.status)), 'gigs'); }
  get filteredProducts() { return this.sortItems(this.products.filter((i) => this.matchesSearch([i.title, i.description, i.freelancerName, i.version, i.license, ...(i.categories || []), ...(i.tags || [])]) && this.matchesStatus(i.status)), 'products'); }
  get filteredDeals() { return this.sortItems(this.deals.filter((i) => this.matchesSearch([i.title, i.productTitle, i.clientName, i.freelancerName, i.adminReviewNote, ...(i.complianceFlags || [])]) && this.matchesStatus(i.status)), 'deals'); }
  get filteredCategories() { return this.categories.filter((i) => this.matchesSearch([i.name, i.description])); }
  get filteredTags() { return this.tags.filter((i) => this.matchesSearch([i.name])); }
  get filteredReports() { return this.sortItems(this.reports.filter((i) => this.matchesSearch([i.targetLabel, i.reason, i.reporterName, i.targetType, i.reviewNote]) && this.matchesStatus(i.status)), 'reports'); }
  get paginatedFreelancers() { return this.paginate(this.filteredFreelancers, 'freelancers'); }
  get paginatedClients() { return this.paginate(this.filteredClients, 'clients'); }
  get paginatedGigs() { return this.paginate(this.filteredGigs, 'gigs'); }
  get paginatedProducts() { return this.paginate(this.filteredProducts, 'products'); }
  get paginatedDeals() { return this.paginate(this.filteredDeals, 'deals'); }
  get paginatedTaxonomyCategories() { return this.filteredCategories; }
  get paginatedTaxonomyTags() { return this.filteredTags; }
  get paginatedReports() { return this.paginate(this.filteredReports, 'reports'); }
  get pendingFreelancers() { return this.freelancers.filter((i) => ['draft', 'pending'].includes(i.validationStatus)); }
  get pendingGigs() { return this.gigs.filter((i) => i.status === 'pending'); }
  get pendingProducts() { return this.products.filter((i) => i.status === 'pending'); }
  get pendingDeals() { return this.deals.filter((i) => i.status === 'pending_admin_review'); }
  get openReports() { return this.reports.filter((i) => ['open', 'reviewing'].includes(i.status)); }
  get adminDisplayName(): string {
    const user = this.authService.currentUserSnapshot();
    return user?.full_name || [user?.prenom, user?.nom].filter(Boolean).join(' ') || 'Admin Flow';
  }
  get adminInitials(): string {
    return this.adminDisplayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'AF';
  }
  get heroStats() {
    return [
      { value: this.stats?.totalFreelancers ?? this.freelancers.length, label: 'Freelancers' },
      { value: this.stats?.totalClients ?? 0, label: 'Clients' },
      { value: this.stats?.totalServices ?? this.gigs.length, label: 'Gigs' },
      { value: this.stats?.totalProducts ?? this.products.length, label: 'Produits' },
    ];
  }
  get revenueSparkPath(): string {
    return 'M 0 50 C 18 43, 28 30, 46 32 S 74 52, 92 44 S 124 20, 142 28 S 164 34, 180 18';
  }
  get activityScaleTicks(): number[] {
    const max = this.maxActivityValue;
    return [max, Math.round(max * 0.66), Math.round(max * 0.33), 0];
  }
  get maxActivityValue(): number {
    const values = this.activityGroups.reduce<number[]>((acc, item) => {
      acc.push(item.projects, item.offers, item.services);
      return acc;
    }, []);
    return Math.max(1, ...values);
  }
  get quickOverviewStats() {
    return [
      { label: 'Taux de reussite', value: '92%', delta: '+4%' },
      { label: 'Projets completes', value: String(this.gigs.filter((item) => item.status === 'approved').length + this.products.filter((item) => item.status === 'approved').length), delta: '+12' },
      { label: 'Satisfaction', value: '4.8 / 5', delta: '+0.3' },
      { label: 'Freelancers actifs', value: String(this.freelancers.filter((item) => item.accountStatus === 'active').length || this.freelancers.length), delta: `+${Math.max(2, this.pendingFreelancers.length)}` },
    ];
  }
  get heroTitle(): string {
    return this.selectedSection === 'overview' ? `Bienvenue, ${this.adminDisplayName}` : this.getSectionLabel(this.selectedSection);
  }
  get heroDescription(): string {
    return {
      overview: 'Gardez la main sur la moderation, les performances et les actions prioritaires depuis un seul espace.',
      freelancers: 'Validez rapidement les profils, suivez l activite et traitez les comptes en attente.',
      clients: 'Consultez les comptes clients, leurs achats et leur niveau d engagement.',
      gigs: 'Passez en revue les services publies et traitez les validations en quelques clics.',
      products: 'Controlez les produits, versions et licences sans quitter le dashboard.',
      deals: 'Verifiez les accords commerciaux et leur conformite avant validation finale.',
      reports: 'Traitez les signalements ouverts et gardez une trace claire de chaque decision.',
      taxonomy: 'Organisez les categories et tags pour garder un catalogue propre et lisible.',
    }[this.selectedSection] || 'Pilotez votre espace admin.';
  }
  get showSidebarBackdrop(): boolean {
    return this.isNavSidebarOpen && !this.isDesktopViewport;
  }
  get shouldShowStatusFilter(): boolean {
    return !['overview', 'taxonomy'].includes(this.selectedSection) && this.availableStatusFilters.length > 1;
  }
  get availableStatusFilters(): AdminStatusFilterOption[] {
    const filters = this.statusFiltersBySection[this.selectedSection] || ['all'];
    return filters.map((value) => ({
      value,
      label: value === 'all' ? 'Tous' : this.getStatusLabel(value),
      count: this.getStatusCountForSection(this.selectedSection, value),
    }));
  }
  get sectionShortcutFilters(): AdminStatusFilterOption[] {
    return this.availableStatusFilters.filter((item) => item.value !== 'all' && item.count > 0).slice(0, 4);
  }
  get hasActiveFilters(): boolean {
    return Boolean(this.searchQuery.trim()) || this.selectedStatusFilter !== 'all';
  }
  getActivityBarHeight(value: number): string {
    return `${Math.max(8, (value / this.maxActivityValue) * 100)}%`;
  }

  loadDashboard(forceRefresh = false): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.adminService.getDashboard(forceRefresh).pipe(finalize(() => (this.isLoading = false))).subscribe({
      next: (dashboard) => {
        this.dashboard = dashboard;
        this.reportNoteById = (dashboard.reports || []).reduce((acc, report) => { acc[report.id] = report.reviewNote || ''; return acc; }, {} as Record<string, string>);
        this.normalizePagination();
        this.refreshOverviewPresentation();
      },
      error: (error) => {
        this.errorMessage = error?.error?.message || 'Impossible de charger le dashboard admin.';
      },
    });
  }

  async updateFreelancerStatus(id: string, validationStatus: string): Promise<void> {
    if (validationStatus === 'rejected') {
      const confirmed = await this.confirmAction('Rejeter ce freelancer ?', 'Cette action changera son statut de validation.');
      if (!confirmed) return;
    }
    this.startSaving();
    this.adminService.updateFreelancerValidation(id, validationStatus).pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        void this.presentToast('Statut freelancer mis a jour.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Mise a jour freelancer impossible.'),
    });
  }

  async updateGigStatus(id: string, status: string): Promise<void> {
    if (status === 'rejected') {
      const confirmed = await this.confirmAction('Rejeter ce gig ?', 'Le gig restera visible dans le dashboard admin avec ce statut.');
      if (!confirmed) return;
    }
    this.startSaving();
    this.adminService.updateGigStatus(id, status).pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        void this.presentToast('Statut du gig mis a jour.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Mise a jour gig impossible.'),
    });
  }

  async updateProductStatus(id: string, status: string): Promise<void> {
    if (status === 'rejected') {
      const confirmed = await this.confirmAction('Rejeter ce produit ?', 'Le produit restera modifiable depuis le dashboard admin.');
      if (!confirmed) return;
    }
    this.startSaving();
    this.adminService.updateProductStatus(id, status).pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        void this.presentToast('Statut du produit mis a jour.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Mise a jour produit impossible.'),
    });
  }

  saveCategory(): void {
    const name = this.categoryName.trim();
    if (!name) {
      this.errorMessage = 'Le nom de categorie est obligatoire.';
      return;
    }
    this.startSaving();
    const request$ = this.editingCategoryId
      ? this.adminService.updateCategory(this.editingCategoryId, name, this.categoryDescription.trim())
      : this.adminService.createCategory(name, this.categoryDescription.trim());
    request$.pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        this.categoryName = '';
        this.categoryDescription = '';
        this.editingCategoryId = '';
        void this.presentToast('Categorie enregistree.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Enregistrement categorie impossible.'),
    });
  }

  editCategory(category: { id: string; name: string; description: string }): void {
    this.editingCategoryId = category.id;
    this.categoryName = category.name;
    this.categoryDescription = category.description;
    this.selectedSection = 'taxonomy';
  }

  renameTag(): void {
    if (!this.tagSource.trim() || !this.tagTarget.trim()) {
      this.errorMessage = 'Les deux champs tag sont obligatoires.';
      return;
    }
    this.startSaving();
    this.adminService.renameTag(this.tagSource.trim(), this.tagTarget.trim()).pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        this.tagSource = '';
        this.tagTarget = '';
        void this.presentToast('Tag renomme.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Renommage tag impossible.'),
    });
  }

  async deleteCategory(id: string): Promise<void> {
    const confirmed = await this.confirmAction('Supprimer cette categorie ?', 'Cette action est definitive si la categorie n est pas utilisee.');
    if (!confirmed) return;
    this.startSaving();
    this.adminService.deleteCategory(id).pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        void this.presentToast('Categorie supprimee.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Suppression categorie impossible.'),
    });
  }

  async deleteTag(name: string): Promise<void> {
    const confirmed = await this.confirmAction(`Supprimer le tag #${name} ?`, 'Cette action retirera le tag des gigs et produits concernes.');
    if (!confirmed) return;
    this.startSaving();
    this.adminService.deleteTag(name).pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        void this.presentToast('Tag supprime.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Suppression tag impossible.'),
    });
  }

  async updateReportStatus(id: string, status: string): Promise<void> {
    if (status === 'dismissed') {
      const confirmed = await this.confirmAction('Ignorer ce signalement ?', 'Le signalement sera marque comme ignore.');
      if (!confirmed) return;
    }
    this.startSaving();
    this.adminService.updateReportStatus(id, status, this.reportNoteById[id] || '').pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        void this.presentToast('Signalement mis a jour.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Mise a jour signalement impossible.'),
    });
  }

  async updateDealStatus(id: string, status: string): Promise<void> {
    if (status === 'rejected') {
      const confirmed = await this.confirmAction('Rejeter cet accord ?', 'La transaction restera bloquee tant qu un accord conforme n est pas repropose.');
      if (!confirmed) return;
    }
    this.startSaving();
    this.adminService.updateDealStatus(id, status, this.reportNoteById[id] || '').pipe(finalize(() => (this.isSaving = false))).subscribe({
      next: () => {
        void this.presentToast('Accord commercial mis a jour.', 'success');
        this.loadDashboard(true);
      },
      error: (error) => this.handleActionError(error, 'Mise a jour accord impossible.'),
    });
  }

  getStatusLabel(status: string): string {
    return { draft: 'Brouillon', pending: 'En attente', approved: 'Approuve', rejected: 'Rejete', active: 'Actif', blocked: 'Bloque', open: 'Ouvert', reviewing: 'En revue', resolved: 'Traite', dismissed: 'Ignore', pending_admin_review: 'Validation admin' }[status] || status;
  }

  getStatusClass(status: string): string {
    return `status-${status || 'default'}`;
  }

  getSectionLabel(section: string): string {
    return {
      overview: 'Vue globale',
      freelancers: 'Freelancers',
      clients: 'Clients',
      gigs: 'Gigs',
      products: 'Produits',
      deals: 'Accords',
      taxonomy: 'Taxonomie',
      reports: 'Signalements',
    }[section] || section;
  }

  getSectionIcon(section: string): string {
    return {
      overview: 'grid-outline',
      freelancers: 'person-outline',
      clients: 'people-outline',
      gigs: 'briefcase-outline',
      products: 'cube-outline',
      deals: 'cash-outline',
      taxonomy: 'pricetags-outline',
      reports: 'flag-outline',
    }[section] || 'ellipse-outline';
  }

  getSearchPlaceholder(): string {
    return {
      overview: 'Rechercher dans le dashboard admin...',
      freelancers: 'Nom, email, bio, competence...',
      clients: 'Nom ou email client...',
      gigs: 'Titre, freelance, categorie, tag...',
      products: 'Titre, version, licence, tag...',
      deals: 'Produit, client, freelancer, note...',
      taxonomy: 'Categorie, description ou tag...',
      reports: 'Cible, raison, reporteur...',
    }[this.selectedSection] || 'Rechercher...';
  }

  getSortDirection(section: string, key: string): string {
    const sort = this.sortBySection[section];
    return sort?.key === key ? sort.direction : '';
  }

  toggleSort(section: string, key: string): void {
    const current = this.sortBySection[section];
    if (!current || current.key !== key) {
      this.sortBySection[section] = { key, direction: 'asc' };
      this.resetSectionPage(section);
      return;
    }
    this.sortBySection[section] = { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
    this.resetSectionPage(section);
  }

  onSearchChange(): void {
    if (this.searchDebounceHandle) {
      clearTimeout(this.searchDebounceHandle);
    }
    this.searchDebounceHandle = setTimeout(() => {
      this.searchQuery = this.liveSearchQuery;
      this.resetAllPages();
    }, 220);
  }

  onStatusFilterChange(): void {
    this.resetAllPages();
  }

  clearSearch(): void {
    if (this.searchDebounceHandle) {
      clearTimeout(this.searchDebounceHandle);
    }
    this.liveSearchQuery = '';
    this.searchQuery = '';
    this.resetAllPages();
  }

  clearAllFilters(focusSearch = false): void {
    this.selectedStatusFilter = 'all';
    this.clearSearch();
    if (focusSearch) {
      this.focusSearch();
    }
  }

  applyStatusFilter(status: string): void {
    if (!this.isStatusAllowedForSection(this.selectedSection, status)) {
      return;
    }
    this.selectedStatusFilter = status;
    this.resetAllPages();
  }

  toggleNavSidebar(): void {
    this.isNavSidebarOpen = !this.isNavSidebarOpen;
  }

  closeNavSidebar(): void {
    this.isNavSidebarOpen = false;
  }

  focusSearch(): void {
    if (typeof document === 'undefined') return;
    const element = document.getElementById(this.searchInputId) as HTMLInputElement | null;
    element?.focus();
  }

  selectSection(section: string): void {
    this.selectSectionWithOptions(section);
  }

  selectSectionWithOptions(section: string, options?: { status?: string; focusSearch?: boolean }): void {
    this.selectedSection = section;
    this.ensureValidStatusFilter(section);
    if (options?.status && this.isStatusAllowedForSection(section, options.status)) {
      this.selectedStatusFilter = options.status;
    }
    if (!this.isDesktopViewport) {
      this.closeNavSidebar();
    }
    if (section !== 'overview' && section !== 'taxonomy' && !this.pageBySection[section]) {
      this.pageBySection[section] = 1;
    }
    this.persistSelectedSection();
    if (options?.focusSearch) {
      this.focusSearch();
    }
  }

  jumpToSection(section: string): void {
    this.selectSectionWithOptions(section, { status: this.reviewShortcutStatusBySection[section] });
  }

  getSectionCount(section: string): number {
    if (section === 'freelancers') return this.filteredFreelancers.length;
    if (section === 'clients') return this.filteredClients.length;
    if (section === 'gigs') return this.filteredGigs.length;
    if (section === 'products') return this.filteredProducts.length;
    if (section === 'deals') return this.filteredDeals.length;
    if (section === 'taxonomy') return this.filteredCategories.length + this.filteredTags.length;
    if (section === 'reports') return this.filteredReports.length;
    return 0;
  }

  getSectionPage(section: string): number {
    return this.pageBySection[section] || 1;
  }

  getSectionTotalPages(section: string): number {
    const total = this.getSectionCount(section);
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  changePage(section: string, delta: number): void {
    const next = this.getSectionPage(section) + delta;
    const max = this.getSectionTotalPages(section);
    this.pageBySection[section] = Math.min(Math.max(1, next), max);
  }

  getPageRangeLabel(section: string): string {
    const total = this.getSectionCount(section);
    if (!total) return '0 / 0';
    const start = (this.getSectionPage(section) - 1) * this.pageSize + 1;
    const end = Math.min(total, start + this.pageSize - 1);
    return `${start}-${end} / ${total}`;
  }

  logout(): void {
    void this.authService.logout().then(() => this.router.navigateByUrl('/login', { replaceUrl: true }));
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyboardShortcut(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.liveSearchQuery) {
        this.clearSearch();
        return;
      }
      if (this.isNavSidebarOpen && !this.isDesktopViewport) {
        this.closeNavSidebar();
      }
      return;
    }
    const isModifier = event.ctrlKey || event.metaKey;
    if (!isModifier || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    this.focusSearch();
  }

  @HostListener('window:resize')
  handleViewportResize(): void {
    this.syncResponsiveState();
  }

  private startSaving(): void {
    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';
  }

  private searchDebounceHandle?: ReturnType<typeof setTimeout>;

  private refreshOverviewPresentation(): void {
    const revenueBase = Math.max(4800, Math.round((this.stats?.platformRevenue || 0) + this.deals.reduce((sum, deal) => sum + (deal.platformFeeAmount || 0), 0) * 2 + this.products.length * 160));
    const revenueSeed = Math.max(5, (this.gigs.length * 3) + (this.products.length * 5) + (this.deals.length * 7) + (this.reports.length * 2));
    const revenuePoints = this.buildDeterministicSeries(revenueSeed, 7, revenueBase * 0.72, revenueBase * 1.02);
    const activitySeed = Math.max(9, this.freelancers.length + this.clients.length + this.gigs.length + this.products.length + this.deals.length);
    const projectBars = this.buildDeterministicSeries(activitySeed + 4, 7, 4, Math.max(9, Math.min(18, this.clients.length + 8)));
    const offerBars = this.buildDeterministicSeries(activitySeed + 13, 7, 3, Math.max(8, Math.min(16, this.deals.length + 7)));
    const serviceBars = this.buildDeterministicSeries(activitySeed + 27, 7, 5, Math.max(10, Math.min(20, this.gigs.length + 10)));
    const previousRevenue = revenuePoints.slice(0, -1).reduce((sum, value) => sum + value, 0) / Math.max(1, revenuePoints.length - 1);
    const delta = ((revenuePoints[revenuePoints.length - 1] - previousRevenue) / Math.max(1, previousRevenue)) * 100;

    this.activityGroups = this.activityLabels.map((label, index) => ({
      label,
      projects: projectBars[index],
      offers: offerBars[index],
      services: serviceBars[index],
    }));
    this.revenueTotalLabel = `${this.formatCompactMoney(revenuePoints.reduce((sum, value) => sum + value, 0) / revenuePoints.length)} TND`;
    this.revenueDeltaLabel = `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`;
    this.revenueDeltaPositive = delta >= 0;

    this.overviewStatCards = [
      {
        label: 'Freelancers',
        value: String(this.stats?.totalFreelancers ?? this.freelancers.length),
        delta: `+${Math.max(2, this.pendingFreelancers.length)} ce mois`,
        tone: 'positive',
        icon: '',
      },
      {
        label: 'Clients',
        value: String(this.stats?.totalClients ?? this.clients.length),
        delta: `+${Math.max(1, (this.clients.length % 5) + 1)} ce mois`,
        tone: 'positive',
        icon: '',
      },
      {
        label: 'Projets en cours',
        value: String(this.gigs.filter((item) => item.status !== 'rejected').length),
        delta: `${Math.max(1, this.pendingGigs.length)} a valider`,
        tone: 'warning',
        icon: '',
      },
      {
        label: 'Produits',
        value: String(this.stats?.totalProducts ?? this.products.length),
        delta: `+${Math.max(1, this.pendingProducts.length)} ajoutes`,
        tone: 'neutral',
        icon: '',
      },
    ];

    this.overviewQuickActions = [
      { label: 'Valider freelancers', icon: 'person-add-outline', section: 'freelancers', badge: this.pendingFreelancers.length || undefined },
      { label: 'Verifier les gigs', icon: 'briefcase-outline', section: 'gigs', badge: this.pendingGigs.length || undefined },
      { label: 'Gerer les produits', icon: 'cube-outline', section: 'products', badge: this.pendingProducts.length || undefined },
      { label: 'Voir les accords', icon: 'card-outline', section: 'deals', badge: this.pendingDeals.length || undefined },
      { label: 'Controler les signalements', icon: 'flag-outline', section: 'reports', badge: this.openReports.length || undefined },
    ];

    this.recentTransactions = (this.deals.length ? this.deals : []).slice(0, 4).map((deal) => ({
      title: deal.title || deal.productTitle || 'Transaction plateforme',
      subtitle: `${deal.clientName || 'Client'} - ${this.getRelativeLabel(deal.updatedAt || deal.createdAt)}`,
      amount: `+${this.formatCompactMoney(deal.amount || deal.platformFeeAmount || 0)} TND`,
      positive: true,
    }));

    if (!this.recentTransactions.length) {
      this.recentTransactions = [
        { title: 'Paiement projet branding', subtitle: 'Client premium - il y a 2h', amount: '+950 TND', positive: true },
        { title: 'Commission plateforme', subtitle: 'Store digital - il y a 5h', amount: '+120 TND', positive: true },
        { title: 'Licence UI kit', subtitle: 'Marketplace - hier', amount: '+310 TND', positive: true },
      ];
    }

    this.recentProjects = [
      ...this.gigs.slice(0, 2).map((gig) => ({
        title: gig.title,
        subtitle: gig.freelancerName || 'Freelancer',
        amount: `${this.formatCompactMoney(gig.price || 0)} TND`,
        status: this.getStatusLabel(gig.status),
        statusTone: this.getStatusClass(gig.status),
      })),
      ...this.products.slice(0, 2).map((product) => ({
        title: product.title,
        subtitle: `${product.freelancerName || 'Freelancer'} - ${product.version || 'v1.0'}`,
        amount: `${this.formatCompactMoney(product.price || 0)} TND`,
        status: this.getStatusLabel(product.status),
        statusTone: this.getStatusClass(product.status),
      })),
    ].slice(0, 4);

    this.spotlightFreelancers = this.freelancers.slice(0, 4).map((freelancer, index) => ({
      name: freelancer.fullName,
      specialty: freelancer.skills?.[0] || freelancer.bio || 'Freelancer verified',
      score: (4.7 + (index * 0.1)).toFixed(1),
      projects: `${Math.max(3, freelancer.gigsCount + freelancer.productsCount)} projets`,
    }));
  }

  private async confirmAction(header: string, message: string): Promise<boolean> {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Confirmer', role: 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }

  private async presentToast(message: string, color: 'success' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      color,
      duration: 2200,
      position: 'top',
    });
    await toast.present();
  }

  private handleActionError(error: any, fallbackMessage: string): void {
    this.errorMessage = error?.error?.message || fallbackMessage;
    void this.presentToast(this.errorMessage, 'danger');
  }

  private matchesSearch(values: Array<string | null | undefined>): boolean {
    const query = this.normalizeSearchTerm(this.searchQuery);
    if (!query) return true;
    return values.some((value) => this.normalizeSearchTerm(value).includes(query));
  }

  private matchesStatus(status: string | null | undefined): boolean {
    return this.selectedStatusFilter === 'all' || (status || '') === this.selectedStatusFilter;
  }

  private getStatusCountForSection(section: string, status: string): number {
    switch (section) {
      case 'freelancers':
        return this.freelancers.filter((item) => this.matchesSearch([item.fullName, item.email, item.bio, ...(item.skills || [])]) && (status === 'all' || item.validationStatus === status)).length;
      case 'clients':
        return this.clients.filter((item) => this.matchesSearch([item.fullName, item.email]) && (status === 'all' || item.accountStatus === status)).length;
      case 'gigs':
        return this.gigs.filter((item) => this.matchesSearch([item.title, item.description, item.freelancerName, ...(item.categories || []), ...(item.tags || [])]) && (status === 'all' || item.status === status)).length;
      case 'products':
        return this.products.filter((item) => this.matchesSearch([item.title, item.description, item.freelancerName, item.version, item.license, ...(item.categories || []), ...(item.tags || [])]) && (status === 'all' || item.status === status)).length;
      case 'deals':
        return this.deals.filter((item) => this.matchesSearch([item.title, item.productTitle, item.clientName, item.freelancerName, item.adminReviewNote, ...(item.complianceFlags || [])]) && (status === 'all' || item.status === status)).length;
      case 'reports':
        return this.reports.filter((item) => this.matchesSearch([item.targetLabel, item.reason, item.reporterName, item.targetType, item.reviewNote]) && (status === 'all' || item.status === status)).length;
      default:
        return 0;
    }
  }

  private paginate<T>(items: T[], section: string): T[] {
    const page = this.getSectionPage(section);
    const start = (page - 1) * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  private normalizePagination(): void {
    for (const section of ['freelancers', 'clients', 'gigs', 'products', 'deals', 'reports']) {
      const max = this.getSectionTotalPages(section);
      this.pageBySection[section] = Math.min(this.getSectionPage(section), max);
    }
  }

  private resetAllPages(): void {
    for (const section of Object.keys(this.pageBySection)) {
      this.pageBySection[section] = 1;
    }
  }

  private resetSectionPage(section: string): void {
    if (this.pageBySection[section]) {
      this.pageBySection[section] = 1;
    }
  }

  private sortItems<T extends Record<string, any>>(items: T[], section: string): T[] {
    const sort = this.sortBySection[section];
    if (!sort) return items;
    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => {
      const left = this.normalizeSortValue(a[sort.key]);
      const right = this.normalizeSortValue(b[sort.key]);
      if (left < right) return -1 * direction;
      if (left > right) return 1 * direction;
      return 0;
    });
  }

  private normalizeSortValue(value: unknown): string | number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const timestamp = Date.parse(value);
      if (!Number.isNaN(timestamp) && value.includes('T')) return timestamp;
      return value.toLowerCase();
    }
    return '';
  }

  private normalizeSearchTerm(value: unknown): string {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  private buildDeterministicSeries(seed: number, count: number, min: number, max: number): number[] {
    let state = seed * 9301 + 49297;
    const values: number[] = [];
    for (let index = 0; index < count; index += 1) {
      state = (state * 233280 + 49297) % 233280;
      const ratio = state / 233280;
      values.push(Math.round(min + ((max - min) * ratio)));
    }
    return values;
  }

  private getRelativeLabel(dateValue: string | null): string {
    if (!dateValue) return 'recent';
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return 'recent';
    const diffMs = Date.now() - date.getTime();
    const diffHours = Math.max(1, Math.round(diffMs / 3_600_000));
    if (diffHours < 24) return `il y a ${diffHours}h`;
    const diffDays = Math.round(diffHours / 24);
    return diffDays <= 1 ? 'hier' : `il y a ${diffDays}j`;
  }

  private formatCompactMoney(value: number): string {
    return new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: value >= 1000 ? 0 : 2,
      maximumFractionDigits: value >= 1000 ? 0 : 2,
    }).format(value);
  }

  private isStatusAllowedForSection(section: string, status: string): boolean {
    return (this.statusFiltersBySection[section] || ['all']).includes(status);
  }

  private ensureValidStatusFilter(section = this.selectedSection): void {
    if (!this.isStatusAllowedForSection(section, this.selectedStatusFilter)) {
      this.selectedStatusFilter = 'all';
    }
  }

  private syncResponsiveState(forceDesktopOpen = false): void {
    if (typeof window === 'undefined') {
      return;
    }
    const nextIsDesktop = window.innerWidth >= this.desktopSidebarBreakpoint;
    const viewportChanged = nextIsDesktop !== this.isDesktopViewport;
    this.isDesktopViewport = nextIsDesktop;

    if (nextIsDesktop && (viewportChanged || forceDesktopOpen)) {
      this.isNavSidebarOpen = true;
    }

    if (!nextIsDesktop && viewportChanged) {
      this.isNavSidebarOpen = false;
    }
  }

  private restoreSelectedSection(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    const storedSection = localStorage.getItem(this.selectedSectionStorageKey) || '';
    if (this.sections.includes(storedSection)) {
      this.selectedSection = storedSection;
    }
    this.ensureValidStatusFilter(this.selectedSection);
  }

  private persistSelectedSection(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    localStorage.setItem(this.selectedSectionStorageKey, this.selectedSection);
  }
}

