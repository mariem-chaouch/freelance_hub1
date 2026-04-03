import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(private auth: AuthService, private router: Router) {}

  async canActivate(): Promise<boolean> {
    await this.auth.init();
    const currentUser = this.auth.currentUserSnapshot();

    if (currentUser?.role !== 'admin') {
      await this.router.navigateByUrl('/home', { replaceUrl: true });
      return false;
    }

    return true;
  }
}
