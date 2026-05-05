import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ClientProfileDto, ClientProfileService } from '../services/client-profile.service';
import { OfferDto, OffersService } from '../services/offers.service';

@Component({
  selector: 'app-client-profile',
  standalone: false,
  templateUrl: './client-profile.page.html',
  styleUrls: ['../freelancer-profile/freelancer-profile.page.scss', './client-profile.page.scss'],
})
export class ClientProfilePage {
  client: ClientProfileDto | null = null;
  isLoading = false;
  isSavingProfile = false;
  isSavingOffer = false;
  deletingOfferId = '';
  isUploadingAvatar = false;
  errorMessage = '';
  profileErrorMessage = '';
  profileSuccessMessage = '';
  offerEditErrorMessage = '';
  deleteOfferErrorMessage = '';
  selectedTab = 'overview';
  selectedOfferForEdit: OfferDto | null = null;
  selectedOfferForDelete: ClientProfileDto['recentOffers'][number] | null = null;
  offerEditForm = {
    title: '',
    description: '',
    budget: null as number | null,
    deadline: '',
    status: 'open',
  };
  profileEditForm = {
    nom: '',
    prenom: '',
    email: '',
  };

  constructor(
    private router: Router,
    private clientProfileService: ClientProfileService,
    private authService: AuthService,
    private offersService: OffersService,
  ) {}

  ionViewWillEnter(): void {
    this.loadProfile();
  }

  get fullName(): string {
    return this.client?.full_name || 'Client';
  }

  get avatarUrl(): string {
    return this.client?.avatarUrl || '';
  }

  get initials(): string {
    const parts = this.fullName.split(' ').filter(Boolean);
    const first = parts[0]?.charAt(0) || 'C';
    const second = parts[1]?.charAt(0) || '';
    return `${first}${second}`.toUpperCase();
  }

  get joinedLabel(): string {
    const value = this.client?.createdAt;
    if (!value) {
      return 'Date inconnue';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return 'Date inconnue';
    }

    return new Intl.DateTimeFormat('fr-FR', {
      month: 'long',
      year: 'numeric',
    }).format(date);
  }

  goBack(): void {
    void this.router.navigateByUrl('/home');
  }

  logout(): void {
    void this.authService.logout().then(() => this.router.navigateByUrl('/login', { replaceUrl: true }));
  }

  openOfferProject(offerId: string): void {
    void this.router.navigate(['/project-detail', 'offer', offerId]);
  }

  get isOfferEditModalOpen(): boolean {
    return !!this.selectedOfferForEdit;
  }

  get isDeleteOfferModalOpen(): boolean {
    return !!this.selectedOfferForDelete;
  }

  getOfferStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      open: 'Ouverte',
      closed: 'Fermee',
      draft: 'Brouillon',
    };
    return labels[status] || status;
  }

  openOfferEditor(offer: ClientProfileDto['recentOffers'][number], event: Event): void {
    event.stopPropagation();
    this.offerEditErrorMessage = '';
    this.selectedOfferForEdit = {
      id: offer.id,
      title: offer.title,
      description: offer.description,
      budget: offer.budget,
      status: offer.status,
      deadline: offer.deadline,
      createdAt: offer.createdAt,
      updatedAt: offer.createdAt,
      clientId: this.client?.id || null,
      clientName: this.client?.full_name || 'Client',
      proposalsCount: 0,
      acceptedProposalId: null,
    };
    this.offerEditForm = {
      title: offer.title,
      description: offer.description,
      budget: offer.budget,
      deadline: offer.deadline ? offer.deadline.slice(0, 10) : '',
      status: offer.status,
    };
  }

  closeOfferEditor(): void {
    this.selectedOfferForEdit = null;
    this.offerEditErrorMessage = '';
  }

  saveOfferChanges(): void {
    const offerId = this.selectedOfferForEdit?.id;
    if (!offerId || this.isSavingOffer) {
      return;
    }

    if (
      !this.offerEditForm.title.trim() ||
      !this.offerEditForm.description.trim() ||
      this.offerEditForm.budget === null ||
      !this.offerEditForm.deadline
    ) {
      this.offerEditErrorMessage = 'Merci de remplir tous les champs requis.';
      return;
    }

    this.isSavingOffer = true;
    this.offerEditErrorMessage = '';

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
        next: () => {
          this.closeOfferEditor();
          this.loadProfile(true);
        },
        error: (error) => {
          this.offerEditErrorMessage = error?.error?.message || "Impossible d'enregistrer les modifications.";
        },
      });
  }

  handleOfferDelete(offer: ClientProfileDto['recentOffers'][number], event: Event): void {
    event.stopPropagation();
    this.deleteOfferErrorMessage = '';

    if (offer.status === 'closed') {
      this.deleteOffer(offer.id);
      return;
    }

    this.selectedOfferForDelete = offer;
  }

  closeDeleteOfferModal(): void {
    this.selectedOfferForDelete = null;
    this.deleteOfferErrorMessage = '';
  }

  confirmDeleteOpenOffer(): void {
    const offerId = this.selectedOfferForDelete?.id;
    if (!offerId) {
      return;
    }

    this.deleteOffer(offerId, true);
  }

  openOffersWorkspace(): void {
    void this.router.navigate(['/client-offers']);
  }

  saveProfile(): void {
    if (!this.client || this.isSavingProfile) {
      return;
    }

    const nom = this.profileEditForm.nom.trim();
    const prenom = this.profileEditForm.prenom.trim();
    const email = this.profileEditForm.email.trim().toLowerCase();

    if (!nom || !prenom || !email) {
      this.profileErrorMessage = 'Merci de remplir le nom, le prenom et l email.';
      this.profileSuccessMessage = '';
      return;
    }

    this.isSavingProfile = true;
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    this.clientProfileService
      .updateMyProfile({ nom, prenom, email })
      .pipe(finalize(() => (this.isSavingProfile = false)))
      .subscribe({
        next: ({ client, user, message }) => {
          this.client = client;
          this.profileEditForm = {
            nom: client.nom || '',
            prenom: client.prenom || '',
            email: client.email || '',
          };
          this.profileSuccessMessage = message || 'Profil mis a jour.';
          this.profileErrorMessage = '';
          void this.authService.syncCurrentUser(user);
        },
        error: (error) => {
          this.profileErrorMessage = error?.error?.message || 'Impossible de mettre a jour le profil.';
          this.profileSuccessMessage = '';
        },
      });
  }

  private deleteOffer(offerId: string, closeConfirmation = false): void {
    if (!offerId || this.deletingOfferId) {
      return;
    }

    this.deletingOfferId = offerId;
    this.deleteOfferErrorMessage = '';

    this.offersService
      .deleteOffer(offerId)
      .pipe(finalize(() => (this.deletingOfferId = '')))
      .subscribe({
        next: () => {
          this.errorMessage = '';
          if (closeConfirmation) {
            this.closeDeleteOfferModal();
          }
          this.loadProfile(true);
        },
        error: (error) => {
          const message = error?.error?.message || "Impossible de supprimer l'offre.";
          this.deleteOfferErrorMessage = message;
          if (!closeConfirmation) {
            this.errorMessage = message;
          }
        },
      });
  }

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || this.isUploadingAvatar) {
      return;
    }

    this.isUploadingAvatar = true;
    this.authService
      .uploadAvatar(file)
      .pipe(finalize(() => (this.isUploadingAvatar = false)))
      .subscribe({
        next: () => this.loadProfile(true),
        error: (error) => {
          this.errorMessage = error?.error?.message || "Impossible de mettre a jour la photo.";
        },
      });
  }

  private loadProfile(forceRefresh = false): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.clientProfileService
      .getMyProfile(forceRefresh)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ client }) => {
          this.client = client;
          this.profileEditForm = {
            nom: client.nom || '',
            prenom: client.prenom || '',
            email: client.email || '',
          };
          this.profileErrorMessage = '';
          this.profileSuccessMessage = '';
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger votre profil.';
          this.client = null;
        },
      });
  }
}
