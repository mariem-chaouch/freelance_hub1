import { Component } from '@angular/core';

@Component({
  selector: 'app-welcome',
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss'],
  standalone: false,
})
export class WelcomePage {
  readonly projectCategories = [
    {
      icon: 'code-slash-outline',
      title: 'Developpement Web',
      description: 'Sites vitrines, plateformes SaaS, backends metier et integrations API.',
      examples: ['Landing pages', 'Dashboards', 'APIs'],
    },
    {
      icon: 'phone-portrait-outline',
      title: 'Applications Mobiles',
      description: 'Applications Android et iOS pour reservation, ecommerce ou productivite.',
      examples: ['Ionic', 'Flutter', 'MVP mobile'],
    },
    {
      icon: 'color-palette-outline',
      title: 'Design UI/UX',
      description: 'Interfaces modernes, parcours utilisateurs clairs et identites visuelles.',
      examples: ['Maquettes', 'Design system', 'Branding'],
    },
    {
      icon: 'megaphone-outline',
      title: 'Marketing Digital',
      description: 'Contenu, acquisition, SEO et campagnes pour faire grandir votre projet.',
      examples: ['SEO', 'Ads', 'Social media'],
    },
  ];

  readonly workflowSteps = [
    {
      number: '01',
      title: 'Decouvrez la plateforme',
      description: 'Parcourez les categories, les services et le store pour comprendre ce qui est disponible.',
    },
    {
      number: '02',
      title: 'Creez votre compte',
      description: 'Inscrivez-vous en tant que client ou freelance selon votre besoin.',
    },
    {
      number: '03',
      title: 'Publiez ou choisissez',
      description: 'Lancez un projet, trouvez un expert ou selectionnez un produit numerique adapte.',
    },
    {
      number: '04',
      title: 'Collaborez simplement',
      description: 'Echangez, avancez sur les livrables et suivez votre progression au meme endroit.',
    },
  ];

  readonly services = [
    {
      icon: 'briefcase-outline',
      label: 'Trouver rapidement',
      title: 'Marketplace de services',
      description: 'Trouvez rapidement des freelances pour vos besoins tech, design ou marketing.',
      details: ['Profils specialises', 'Lecture simple des competences', 'Demarrage plus rapide'],
    },
    {
      icon: 'folder-open-outline',
      label: 'Structurer un besoin',
      title: 'Publication de projets',
      description: 'Exposez votre besoin, recevez des propositions et comparez les profils.',
      details: ['Brief clair', 'Comparaison des propositions', 'Vision plus organisee'],
    },
    {
      icon: 'bag-handle-outline',
      label: 'Accelerer la production',
      title: 'Store de produits numeriques',
      description: 'Accedez a des kits, templates, plugins et ressources pretes a l emploi.',
      details: ['Templates', 'Starter kits', 'Ressources reutilisables'],
    },
    {
      icon: 'chatbubble-ellipses-outline',
      label: 'Mieux collaborer',
      title: 'Espace de communication',
      description: 'Centralisez les echanges entre clients et freelances au sein de l application.',
      details: ['Conversations centralisees', 'Suivi plus fluide', 'Communication continue'],
    },
  ];

  readonly quickStats = [
    {
      value: '4+',
      label: 'domaines couverts',
      detail: 'Web, mobile, design et marketing',
      icon: 'layers-outline',
    },
    {
      value: '1',
      label: 'plateforme centralisee',
      detail: 'Projets, services et produits au meme endroit',
      icon: 'grid-outline',
    },
    {
      value: '100%',
      label: 'experience guidee',
      detail: 'Un parcours clair pour demarrer rapidement',
      icon: 'sparkles-outline',
    },
  ];
}
