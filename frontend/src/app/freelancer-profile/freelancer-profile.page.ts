import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-freelancer-profile',
  standalone: false,
  templateUrl: './freelancer-profile.page.html',
  styleUrls: ['./freelancer-profile.page.scss'],
})
export class FreelancerProfilePage {
  // Ajout d'un indicateur pour savoir si c'est le profil du freelancer connecté ou d'un autre
  isOwnProfile = false; // Mettre true pour le profil du freelancer connecté
  
  // Nombre de notifications non lues
  unreadNotificationsCount = 3; // À remplacer par la vraie valeur depuis le service
  
  // Configuration de la navbar inférieure
  readonly bottomNavItems: Array<{
    label: string;
    icon: string;
    route: string;
    activePrefixes: string[];
  }> = [
    { label: 'Services', icon: 'briefcase-outline', route: '/home', activePrefixes: ['/services'] },
    { label: 'Store', icon: 'bag-handle-outline', route: '/home', activePrefixes: ['/store'] },
    { label: 'Accueil', icon: 'home-outline', route: '/home', activePrefixes: ['/home'] },
    { label: 'Messages', icon: 'chatbubble-ellipses-outline', route: '/messages', activePrefixes: ['/messages'] },
    { label: 'Profil', icon: 'person-outline', route: '/freelancer-profile/1', activePrefixes: ['/freelancer-profile'] },
  ];

  freelancer = {
    id: 1,
    name: 'arwa fessi',
    role: 'Développeuse Full Stack',
    location: 'tunis, Tunisie',
    rating: 4.8,
    totalReviews: 24,
    completedProjects: 47,
    yearsExperience: 5,
    clients: 32,
    bio: 'Développeuse passionnée avec 5 ans d\'expérience. Je crée des applications web et mobiles modernes et performantes. Diplômée en génie logiciel.',
    skills: ['Angular', 'Ionic', 'Node.js', 'TypeScript', 'JavaScript', 'React', 'MongoDB', 'Firebase'],
    hourlyRate: '50€',
    availability: 'Disponible immédiatement',
    languages: [
      { name: 'Français', level: 'Natif' },
      { name: 'Anglais', level: 'Courant' },
      { name: 'Espagnol', level: 'Intermédiaire' }
    ],
    portfolio: [
      { id: 1, image: 'https://picsum.photos/400/400?random=1', title: 'App E-commerce', category: 'Mobile', year: 2024 },
      { id: 2, image: 'https://picsum.photos/400/400?random=2', title: 'Site Vitrine', category: 'Web', year: 2023 },
      { id: 3, image: 'https://picsum.photos/400/400?random=3', title: 'Dashboard Admin', category: 'Web', year: 2023 },
      { id: 4, image: 'https://picsum.photos/400/400?random=4', title: 'App Fitness', category: 'Mobile', year: 2024 },
      { id: 5, image: 'https://picsum.photos/400/400?random=5', title: 'E-learning Platform', category: 'Web', year: 2023 },
      { id: 6, image: 'https://picsum.photos/400/400?random=6', title: 'App Banking', category: 'Mobile', year: 2024 }
    ],
    certifications: [
      { name: 'AWS Certified Developer', issuer: 'Amazon', year: 2023 },
      { name: 'Angular Certification', issuer: 'Google', year: 2022 },
      { name: 'Ionic Professional', issuer: 'Ionic', year: 2023 },
      { name: 'Scrum Master', issuer: 'Scrum Alliance', year: 2022 }
    ],
    education: [
      { degree: 'Master en Génie Logiciel', school: 'Université Paris-Saclay', year: '2019-2021' },
      { degree: 'Licence Informatique', school: 'Université Paris-Diderot', year: '2016-2019' }
    ],
    experience: [
      { 
        position: 'Développeuse Full Stack Senior', 
        company: 'TechSolutions', 
        period: '2022-Présent',
        description: 'Développement d\'applications web et mobiles pour des clients enterprise.'
      },
      { 
        position: 'Développeuse Frontend', 
        company: 'Digital Agency', 
        period: '2021-2022',
        description: 'Création d\'interfaces utilisateur responsive avec Angular et Ionic.'
      },
      { 
        position: 'Stage Développement Web', 
        company: 'StartupInnov', 
        period: '2020-2021',
        description: 'Participation au développement d\'une application de gestion de projet.'
      }
    ],
    reviews: [
      { 
        id: 1,
        client: 'Jean Dupont', 
        rating: 5, 
        comment: 'Excellent travail, très professionnelle, à l\'écoute et livré dans les temps.',
        date: '2024-02-15',
        project: 'Application E-commerce'
      },
      { 
        id: 2,
        client: 'Marie Lambert', 
        rating: 4.5, 
        comment: 'Très bonne collaboration, je recommande vivement !',
        date: '2024-01-20',
        project: 'Site Vitrine'
      },
      { 
        id: 3,
        client: 'Pierre Martin', 
        rating: 5, 
        comment: 'Une experte dans son domaine, a su répondre à tous nos besoins.',
        date: '2023-12-10',
        project: 'Dashboard Admin'
      }
    ],
    socialLinks: {
      linkedin: 'https://linkedin.com/in/helenamartin',
      github: 'https://github.com/helenamartin',
      portfolio: 'https://helenamartin.dev'
    },
    badges: [
      { name: 'Expert Vérifié', icon: 'shield-checkmark-outline' },
      { name: 'Top Rated', icon: 'star-outline' },
      { name: 'Réponse rapide', icon: 'time-outline' },
      { name: 'Paiement sécurisé', icon: 'lock-closed-outline' }
    ]
  };

  selectedTab: string = 'portfolio'; // portfolio, reviews, about
  
  // Pour la pagination du portfolio
  portfolioLimit = 4;
  
  showAllPortfolio = false;

  constructor(private router: Router, private auth: AuthService) { }

  togglePortfolio() {
    this.showAllPortfolio = !this.showAllPortfolio;
  }

  get displayedPortfolio() {
    return this.showAllPortfolio ? 
      this.freelancer.portfolio : 
      this.freelancer.portfolio.slice(0, this.portfolioLimit);
  }

  get hasMorePortfolio() {
    return this.freelancer.portfolio.length > this.portfolioLimit;
  }

  getRatingStars(rating: number): number[] {
    return Array(5).fill(0).map((_, index) => index + 1);
  }

  getAverageRating(): number {
    const total = this.freelancer.reviews.reduce((sum, review) => sum + review.rating, 0);
    return total / this.freelancer.reviews.length;
  }

  getRatingPercentage(rating: number): number {
    const count = this.freelancer.reviews.filter(r => Math.floor(r.rating) === rating).length;
    return (count / this.freelancer.reviews.length) * 100;
  }

  getRatingCount(rating: number): number {
    return this.freelancer.reviews.filter(review => review.rating === rating).length;
  }

  contactFreelancer() {
    console.log('Contacter le freelancer');
    // Implémenter la logique de contact
  }

  hireFreelancer() {
    console.log('Embaucher le freelancer');
    // Implémenter la logique d'embauche
  }

  shareProfile() {
    console.log('Partager le profil');
    // Implémenter la logique de partage
  }

  saveFreelancer() {
    console.log('Sauvegarder le profil');
    // Implémenter la logique de sauvegarde
  }

  reportFreelancer() {
    console.log('Signaler le profil');
    // Implémenter la logique de signalement
  }

  // Méthode pour vérifier si un item de la navbar est actif
  isBottomNavItemActive(item: { route: string; activePrefixes: string[] }): boolean {
    return item.activePrefixes.some((prefix) => this.router.url.startsWith(prefix));
  }

  // Méthode pour naviguer
  navigateTo(route: string) {
    this.router.navigate([route]);
  }

  openNotifications() {
    console.log('Ouvrir les notifications');
    // À implémenter plus tard
    // this.router.navigate(['/notifications']);
  }

  async logout() {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}