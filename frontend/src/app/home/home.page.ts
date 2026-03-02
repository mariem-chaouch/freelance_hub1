import { Component } from '@angular/core';
import { HOME_NAV_ITEMS, HomeNavItem } from './navigation';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  readonly navItems: HomeNavItem[] = HOME_NAV_ITEMS;
  readonly stats = [
    { value: '1,500+', label: 'Freelancers' },
    { value: '3,200+', label: 'Projets' },
    { value: '4.8★', label: 'Note moyenne' },
  ];

  readonly categories = [
    { title: 'Developpement Web', services: '450 services', icon: 'code-slash-outline', featured: false },
    { title: 'Design Graphique', services: '320 services', icon: 'color-palette-outline', featured: false },
    { title: 'Video & Animation', services: '180 services', icon: 'videocam-outline', featured: false },
    { title: 'Redaction', services: '210 services', icon: 'create-outline', featured: true },
    { title: 'Marketing Digital', services: '275 services', icon: 'paper-plane-outline', featured: false },
    { title: 'Traduction', services: '140 services', icon: 'globe-outline', featured: false },
  ];

  readonly freelancers = [
    { name: 'Sophie Martin', role: 'UI/UX Designer', rating: '4.9', reviews: '127', price: '45 EUR/h', initials: 'S', image: '' },
    { name: 'Thomas Dubois', role: 'Developpeur Full Stack', rating: '5', reviews: '203', price: '65 EUR/h', initials: 'T', image: 'assets/icon/favicon.png' },
  ];
}
