
import { Component, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AlertController, ToastController } from '@ionic/angular';
import { AuthService } from '../services/auth.service';
import { AdminDashboardResponse, AdminDealDto, AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.page.html',
  styleUrls: ['./admin-dashboard.page.scss'],
  standalone: false,
})
export class AdminDashboardPage {
  readonly sections = ['overview', 'freelancers', 'gigs', 'products', 'deals', 'taxonomy', 'reports'];
  readonly statusFilters = ['all', 'draft', 'pending', 'approved', 'rejected', 'open', 'reviewing', 'resolved', 'dismissed', 'pending_admin_review'];
  readonly pageSize = 8;
  readonly searchInputId = 'admin-dashboard-search';
  selectedSection = 'overview';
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
  sortBySection: Record<string, { key: string; direction: 'asc' | 'desc' }> = {
    freelancers: { key: 'fullName', direction: 'asc' },
    gigs: { key: 'title', direction: 'asc' },
    products: { key: 'title', direction: 'asc' },
    deals: { key: 'updatedAt', direction: 'desc' },
    reports: { key: 'createdAt', direction: 'desc' },
  };
  pageBySection: Record<string, number> = {
    freelancers: 1,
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
  get gigs() { return this.dashboard?.gigs || []; }
  get products() { return this.dashboard?.products || []; }
  get categories() { return this.dashboard?.categories || []; }
  get tags() { return this.dashboard?.tags || []; }
  get reports() { return this.dashboard?.reports || []; }
  get deals(): AdminDealDto[] { return this.dashboard?.deals || []; }
  get filteredFreelancers() { return this.sortItems(this.freelancers.filter((i) => this.matchesSearch([i.fullName, i.email, i.bio, ...(i.skills || [])]) && this.matchesStatus(i.validationStatus)), 'freelancers'); }
  get filteredGigs() { return this.sortItems(this.gigs.filter((i) => this.matchesSearch([i.title, i.description, i.freelancerName, ...(i.categories || []), ...(i.tags || [])]) && this.matchesStatus(i.status)), 'gigs'); }
  get filteredProducts() { return this.sortItems(this.products.filter((i) => this.matchesSearch([i.title, i.description, i.freelancerName, i.version, i.license, ...(i.categories || []), ...(i.tags || [])]) && this.matchesStatus(i.status)), 'products'); }
  get filteredDeals() { return this.sortItems(this.deals.filter((i) => this.matchesSearch([i.title, i.productTitle, i.clientName, i.freelancerName, i.adminReviewNote, ...(i.complianceFlags || [])]) && this.matchesStatus(i.status)), 'deals'); }
  get filteredCategories() { return this.categories.filter((i) => this.matchesSearch([i.name, i.description])); }
  get filteredTags() { return this.tags.filter((i) => this.matchesSearch([i.name])); }
  get filteredReports() { return this.sortItems(this.reports.filter((i) => this.matchesSearch([i.targetLabel, i.reason, i.reporterName, i.targetType, i.reviewNote]) && this.matchesStatus(i.status)), 'reports'); }
  get paginatedFreelancers() { return this.paginate(this.filteredFreelancers, 'freelancers'); }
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

  loadDashboard(forceRefresh = false): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.adminService.getDashboard(forceRefresh).pipe(finalize(() => (this.isLoading = false))).subscribe({
      next: (dashboard) => {
        this.dashboard = dashboard;
        this.reportNoteById = (dashboard.reports || []).reduce((acc, report) => { acc[report.id] = report.reviewNote || ''; return acc; }, {} as Record<string, string>);
        this.normalizePagination();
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

  focusSearch(): void {
    if (typeof document === 'undefined') return;
    const element = document.getElementById(this.searchInputId) as HTMLInputElement | null;
    element?.focus();
  }

  selectSection(section: string): void {
    this.selectedSection = section;
    if (section !== 'overview' && section !== 'taxonomy' && !this.pageBySection[section]) {
      this.pageBySection[section] = 1;
    }
  }

  getSectionCount(section: string): number {
    if (section === 'freelancers') return this.filteredFreelancers.length;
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
    const isModifier = event.ctrlKey || event.metaKey;
    if (!isModifier || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    this.focusSearch();
  }

  private startSaving(): void {
    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';
  }

  private searchDebounceHandle?: ReturnType<typeof setTimeout>;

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

  private paginate<T>(items: T[], section: string): T[] {
    const page = this.getSectionPage(section);
    const start = (page - 1) * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  private normalizePagination(): void {
    for (const section of ['freelancers', 'gigs', 'products', 'deals', 'reports']) {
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
}

