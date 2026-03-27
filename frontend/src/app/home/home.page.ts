import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  isAuthenticated = false;
  isProfileMenuOpen = false;
  isScrolled = false;
  readonly profileAvatar = 'https://i.pravatar.cc/120?img=11';
  unreadNotificationsCount = 3;

  readonly bottomNavItems: Array<{
    label: string;
    icon: string;
    route: string;
    activePrefixes: string[];
  }> = [
    { label: 'Services', icon: 'briefcase-outline', route: '/home', activePrefixes: ['/services'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/store', activePrefixes: ['/store'] }, // ← Route du store
    { label: 'Accueil', icon: 'home-outline', route: '/home', activePrefixes: ['/home'] },
    { label: 'Messages', icon: 'chatbubble-ellipses-outline', route: '/messages', activePrefixes: ['/messages'] },
    { label: 'Profil', icon: 'person-outline', route: '/freelancer-profile/1', activePrefixes: ['/freelancer-profile'] },
  ];

  categories: Array<{ id: number; icon: string; name: string; count: number }> = [
    { id: 1, icon: 'code-slash-outline', name: 'Developpement', count: 420 },
    { id: 2, icon: 'color-palette-outline', name: 'Design', count: 310 },
    { id: 3, icon: 'megaphone-outline', name: 'Marketing', count: 260 },
    { id: 4, icon: 'camera-outline', name: 'Photo & Video', count: 145 },
  ];

  recommendedFreelancers: Array<{
    id: number;
    avatar: string;
    name: string;
    role: string;
    online: boolean;
    rating: number;
    reviews: number;
    hourlyRate: string;
  }> = [
    {
      id: 1,
      avatar: 'https://i.pravatar.cc/150?img=11',
      name: 'Helena Martin',
      role: 'Full Stack Developer',
      online: true,
      rating: 4.8,
      reviews: 124,
      hourlyRate: '50 EUR',
    },
    {
      id: 2,
      avatar: 'https://i.pravatar.cc/150?img=20',
      name: 'Omar Ben Ali',
      role: 'UI/UX Designer',
      online: false,
      rating: 4.7,
      reviews: 96,
      hourlyRate: '42 EUR',
    },
  ];

  recentProjects: Array<{
    id: number;
    title: string;
    category: string;
    budgetType: 'fixed' | 'hourly';
    budget: string;
    description: string;
    date: string;
    proposals: number;
    clientAvatar: string;
    client: string;
  }> = [
    {
      id: 1,
      title: 'Creation application Ionic',
      category: 'Developpement Mobile',
      budgetType: 'fixed',
      budget: '1200 EUR',
      description: 'Application mobile pour gestion de rendez-vous avec espace client.',
      date: 'Aujourd hui',
      proposals: 14,
      clientAvatar: 'https://i.pravatar.cc/100?img=32',
      client: 'Sophie L.',
    },
    {
      id: 2,
      title: 'Refonte landing page SaaS',
      category: 'Design',
      budgetType: 'hourly',
      budget: '35 EUR/h',
      description: 'Ameliorer UX et conversions sur landing page B2B.',
      date: 'Hier',
      proposals: 9,
      clientAvatar: 'https://i.pravatar.cc/100?img=45',
      client: 'Karim T.',
    },
  ];

  steps: Array<{ number: number; icon: string; title: string; description: string }> = [
    { number: 1, icon: 'search-outline', title: 'Publiez votre besoin', description: 'Decrivez votre projet en quelques lignes.' },
    { number: 2, icon: 'people-outline', title: 'Comparez les profils', description: 'Consultez les portfolios et avis clients.' },
    { number: 3, icon: 'checkmark-done-outline', title: 'Collaborez', description: 'Choisissez le bon freelance et lancez le projet.' },
  ];

  testimonials: Array<{ avatar: string; name: string; role: string; text: string; rating: number }> = [
    {
      avatar: 'https://i.pravatar.cc/100?img=52',
      name: 'Nadia R.',
      role: 'Fondatrice startup',
      text: 'Plateforme tres simple. J ai trouve un developpeur en 24h.',
      rating: 5,
    },
    {
      avatar: 'https://i.pravatar.cc/100?img=61',
      name: 'Mehdi K.',
      role: 'Product Manager',
      text: 'Le matching est pertinent et les profils sont bien qualifies.',
      rating: 4,
    },
  ];

  constructor(private auth: AuthService, private router: Router) {}

  async ngOnInit() {
    await this.auth.init();
    this.auth.authState().subscribe((isAuthenticated) => {
      this.isAuthenticated = isAuthenticated;
    });
  }

  onScroll(event: any) {
    const scrollTop = event.detail.scrollTop;
    this.isScrolled = scrollTop > 50;
  }

  toggleProfileMenu() {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
  }

  closeProfileMenu() {
    this.isProfileMenuOpen = false;
  }

  goToProfile() {
    this.closeProfileMenu();
    void this.router.navigate(['/freelancer-profile', 1]);
  }

  async logout() {
    this.closeProfileMenu();
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  isBottomNavItemActive(item: { route: string; activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  openNotifications() {
    console.log('Ouvrir les notifications');
  }
}