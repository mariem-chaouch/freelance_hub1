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
  errorMessage = '';
  isSubmitting = false;

  constructor(private auth: AuthService, private router: Router) {}

  ngOnInit() {}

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
      })
      .pipe(finalize(() => (this.isSubmitting = false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/home', { replaceUrl: true }),
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Inscription impossible.';
        },
      });
  }
}
