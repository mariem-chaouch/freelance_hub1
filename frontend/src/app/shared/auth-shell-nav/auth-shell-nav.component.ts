import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-auth-shell-nav',
  templateUrl: './auth-shell-nav.component.html',
  styleUrls: ['./auth-shell-nav.component.scss'],
  standalone: false,
})
export class AuthShellNavComponent implements OnInit, OnDestroy {
  readonly navItems: Array<{
    label: string;
    icon: string;
    route: string;
    activePrefixes: string[];
  }> = [
    { label: 'Services', icon: 'briefcase-outline', route: '/gigs', activePrefixes: ['/gigs'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/store', activePrefixes: ['/store'] },
    { label: 'Accueil', icon: 'home-outline', route: '/home', activePrefixes: ['/home'] },
    { label: 'Messages', icon: 'chatbubble-ellipses-outline', route: '/messages', activePrefixes: ['/messages'] },
    { label: 'Profil', icon: 'person-outline', route: '/client-profile', activePrefixes: ['/freelancer-profile', '/client-profile'] },
  ];

  constructor(
    private router: Router,
    private auth: AuthService,
  ) {}

  private userSubscription?: Subscription;

  async ngOnInit(): Promise<void> {
    await this.auth.init();
    this.updateProfileRoute();
    this.userSubscription = this.auth.currentUserState().subscribe(() => {
      this.updateProfileRoute();
    });
  }

  ngOnDestroy(): void {
    this.userSubscription?.unsubscribe();
  }

  navigateTo(route: string): void {
    void this.router.navigateByUrl(route);
  }

  isActive(item: { activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  private updateProfileRoute(): void {
    const currentUser = this.auth.currentUserSnapshot();
    this.navItems[this.navItems.length - 1].route =
      currentUser?.role === 'freelancer' && currentUser.id
        ? `/freelancer-profile/${currentUser.id}`
        : '/client-profile';
  }
}
