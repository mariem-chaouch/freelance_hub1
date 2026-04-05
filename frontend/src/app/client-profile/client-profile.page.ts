import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ClientProfileDto, ClientProfileService } from '../services/client-profile.service';

@Component({
  selector: 'app-client-profile',
  standalone: false,
  templateUrl: './client-profile.page.html',
  styleUrls: ['../freelancer-profile/freelancer-profile.page.scss', './client-profile.page.scss'],
})
export class ClientProfilePage {
  client: ClientProfileDto | null = null;
  isLoading = false;
  isUploadingAvatar = false;
  errorMessage = '';
  selectedTab = 'overview';

  constructor(
    private router: Router,
    private clientProfileService: ClientProfileService,
    private authService: AuthService,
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

  openOffersWorkspace(): void {
    void this.router.navigate(['/client-offers']);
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
        next: () => this.loadProfile(),
        error: (error) => {
          this.errorMessage = error?.error?.message || "Impossible de mettre a jour la photo.";
        },
      });
  }

  private loadProfile(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.clientProfileService
      .getMyProfile()
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ client }) => {
          this.client = client;
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger votre profil.';
          this.client = null;
        },
      });
  }
}
