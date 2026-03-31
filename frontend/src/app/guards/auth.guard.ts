import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
  constructor(private auth: AuthService, private router: Router) {}

  async canActivate() {
    await this.auth.init();
    const isAuth = await firstValueFrom(this.auth.authState());
    if (!isAuth) {
      this.router.navigateByUrl('/', { replaceUrl: true });
      return false;
    }
    return true;
  }
}
