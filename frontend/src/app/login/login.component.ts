import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
  standalone: false,
})


export class LoginComponent implements OnInit {
  //declaration des variabels
  email = '';
  password = '';
  errorMessage = '';
  isSubmitting = false;

  constructor(private auth: AuthService, private router: Router) {}

  ngOnInit() {}
//methode de login
  login() {
    this.errorMessage = '';//Clear old error before new request.
//Frontend Validation des champs
    if (!this.email.trim() || !this.password.trim()) {
      this.errorMessage = 'Veuillez renseigner votre email et votre mot de passe.';
      return;
    }

    this.isSubmitting = true;//Activate Loading State(Disables button / Changes text to "Connexion...")
    this.auth//appel de backend pour se connecter
      .login(this.email.trim(), this.password)
      .pipe(finalize(() => (this.isSubmitting = false)))//So loading stops in both cases(success/error)
      .subscribe({
        next: () => this.router.navigateByUrl(this.getPostLoginRoute(), { replaceUrl: true }),
        error: (error) => {
          if (error?.status === 0 || error?.status === 502 || error?.status === 503 || error?.status === 504) {
            this.errorMessage = 'Serveur inaccessible. Verifiez le backend (localhost:8000) ou utilisez 10.0.2.2:8000 sur emulateur Android.';
            return;
          }
          if (error?.status === 404) {
            this.errorMessage = "Route d'authentification introuvable. Verifiez l'URL API ou le proxy.";
            return;
          }
          this.errorMessage = error?.error?.message || 'Connexion impossible.';
        },
      });
  }

  private getPostLoginRoute(): string {
    const currentUser = this.auth.currentUserSnapshot();

    if (currentUser?.role === 'admin') {
      return '/admin';
    }

    return '/home';
  }
}
