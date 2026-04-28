import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-signin',
  templateUrl: './signin.component.html',
  styleUrls: ['./signin.component.scss'],
  standalone: false,
})
export class SigninComponent implements OnInit {
  fullName = '';
  email = '';
  password = '';
  role = 'client';
  avatarFile: File | null = null;
  avatarPreview = '';
  errorMessage = '';
  isSubmitting = false;

  constructor(private auth: AuthService, private router: Router) {}

  ngOnInit() {}

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    this.avatarFile = file;

    if (!file) {
      this.avatarPreview = '';
      return;
    }

    this.avatarPreview = URL.createObjectURL(file);
  }

  signup() {
    this.errorMessage = '';

    if (!this.fullName.trim() || !this.email.trim() || !this.password.trim()) {
      this.errorMessage = 'Veuillez remplir tous les champs.';
      return;
    }

    this.isSubmitting = true;
    this.auth
      .signup({
        full_name: this.fullName.trim(),
        email: this.email.trim(),
        password: this.password,
        role: this.role,
        avatar: this.avatarFile,
      })
      .pipe(finalize(() => (this.isSubmitting = false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/home', { replaceUrl: true }),
        error: (error) => {
          if (error?.status === 0 || error?.status === 502 || error?.status === 503 || error?.status === 504) {
            this.errorMessage = 'Serveur inaccessible. Verifiez le backend (localhost:8000) ou utilisez 10.0.2.2:8000 sur emulateur Android.';
            return;
          }
          if (error?.status === 404) {
            this.errorMessage = "Route d'authentification introuvable. Verifiez l'URL API ou le proxy.";
            return;
          }
          this.errorMessage = error?.error?.message || 'Inscription impossible.';
        },
      });
  }
}
