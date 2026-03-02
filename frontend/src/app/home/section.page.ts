import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HOME_NAV_ITEMS, HomeNavItem } from './navigation';

type SectionCard = {
  title: string;
  text: string;
  meta: string;
  icon: string;
};

type SectionPageContent = {
  eyebrow: string;
  title: string;
  subtitle: string;
  cards: SectionCard[];
  heroMetric: string;
  heroLabel: string;
};

const SECTION_CONTENT: Record<string, SectionPageContent> = {
  gigs: {
    eyebrow: 'Opportunites triees',
    title: 'Des gigs clairs, rapides a lancer',
    subtitle: 'Parcourez les missions populaires et publiez une demande en quelques secondes.',
    heroMetric: '240+',
    heroLabel: 'missions actives',
    cards: [
      { title: 'Landing page React', text: 'Prototype moderne avec animations et responsive complet.', meta: 'Budget 350 EUR', icon: 'code-slash-outline' },
      { title: 'Audit SEO express', text: 'Analyse technique, contenu et priorites de correction.', meta: 'Livraison 48h', icon: 'analytics-outline' },
      { title: 'Motion design reel', text: 'Capsule verticale pour campagne produit et reseaux sociaux.', meta: '3 freelancers disponibles', icon: 'film-outline' },
    ],
  },
  products: {
    eyebrow: 'Store digital',
    title: 'Produits prets a vendre et acheter',
    subtitle: 'Templates, packs graphiques et assets numeriques dans une vitrine simple.',
    heroMetric: '1.2k',
    heroLabel: 'produits listes',
    cards: [
      { title: 'Kit UI SaaS', text: 'Composants Figma, pages dashboard et variantes mobile.', meta: 'A partir de 29 EUR', icon: 'layers-outline' },
      { title: 'Pack branding', text: 'Logos, palettes et mockups pour lancer une identite forte.', meta: 'Top vente', icon: 'color-palette-outline' },
      { title: 'Preset video', text: 'Transitions, titres et LUTs pour productions courtes.', meta: '42 packs disponibles', icon: 'videocam-outline' },
    ],
  },
  chat: {
    eyebrow: 'Collaboration fluide',
    title: 'Suivez vos echanges sans friction',
    subtitle: 'Centralisez messages, briefs et validations dans une interface legere.',
    heroMetric: '89%',
    heroLabel: 'reponses en moins de 2h',
    cards: [
      { title: 'Conversation client', text: 'Brief complet, pieces jointes et prochaines etapes visibles.', meta: 'Dernier message il y a 12 min', icon: 'chatbubbles-outline' },
      { title: 'Canal projet', text: 'Feedback design, demandes de correction et validation finale.', meta: '6 membres actifs', icon: 'albums-outline' },
      { title: 'Support prioritaire', text: 'Assistance rapide pour les commandes et paiements sensibles.', meta: 'Temps moyen 9 min', icon: 'headset-outline' },
    ],
  },
  profile: {
    eyebrow: 'Compte FreelanceHub',
    title: 'Pilotez votre presence et votre activite',
    subtitle: 'Mettez en avant votre profil, vos resultats et vos preferences de travail.',
    heroMetric: '4.9',
    heroLabel: 'note publique',
    cards: [
      { title: 'Profil public', text: 'Photo, expertise, portfolio et specialites visibles par les clients.', meta: 'Completion 92%', icon: 'person-circle-outline' },
      { title: 'Disponibilite', text: 'Annoncez vos horaires, delais et charge de travail actuelle.', meta: 'Disponible cette semaine', icon: 'calendar-clear-outline' },
      { title: 'Paiements', text: 'Historique des gains, retraits et methode de facturation.', meta: 'Dernier retrait valide', icon: 'card-outline' },
    ],
  },
};

@Component({
  selector: 'app-section-page',
  templateUrl: './section.page.html',
  styleUrls: ['./section.page.scss'],
  standalone: false,
})
export class SectionPage {
  readonly navItems: HomeNavItem[] = HOME_NAV_ITEMS;
  readonly content: SectionPageContent;

  constructor(route: ActivatedRoute) {
    const pageKey = route.snapshot.data['pageKey'] as string;
    this.content = SECTION_CONTENT[pageKey] ?? SECTION_CONTENT['gigs'];
  }
}
