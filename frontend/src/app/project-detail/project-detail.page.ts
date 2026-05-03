import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { MessagesService } from '../messages/messages.service';
import { AuthService } from '../services/auth.service';
import { FreelancersService } from '../services/freelancers.service';
import { OffersService } from '../services/offers.service';
import {
  GigProjectDetailDto,
  OfferProjectDetailDto,
  ProductProjectDetailDto,
  ProjectDetailsService,
  ProjectSource,
} from '../services/project-details.service';

type ProjectDetailViewModel = {
  id: string;
  source: ProjectSource;
  title: string;
  description: string;
  amountLabel: string;
  statusLabel: string;
  ownerLabel: string;
  ownerValue: string;
  ownerId: string | null;
  ownerIsFreelancer: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  deadline: string | null;
  chips: string[];
  asideTitle: string;
  asideValue: string;
};

@Component({
  selector: 'app-project-detail',
  templateUrl: './project-detail.page.html',
  styleUrls: ['./project-detail.page.scss'],
  standalone: false,
})
export class ProjectDetailPage {
  isLoading = false;
  isContactLoading = false;
  isSubmittingFeedback = false;
  isSubmittingProposal = false;
  errorMessage = '';
  feedbackErrorMessage = '';
  proposalErrorMessage = '';
  feedbackComment = '';
  proposalMessage = '';
  proposalAmount: number | null = null;
  project: ProjectDetailViewModel | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private projectDetailsService: ProjectDetailsService,
    private messagesService: MessagesService,
    private freelancersService: FreelancersService,
    private offersService: OffersService,
    private authService: AuthService,
  ) {}

  ionViewWillEnter(): void {
    void this.initializePage();
  }

  goBack(): void {
    if (window.history.length > 1) {
      void this.router.navigateByUrl(this.getFallbackRoute(), { replaceUrl: true });
      return;
    }

    void this.router.navigateByUrl(this.getFallbackRoute());
  }

  get hasChips(): boolean {
    return !!this.project?.chips.length;
  }

  get canOpenOwnerProfile(): boolean {
    return !!this.project?.ownerId && this.project.ownerIsFreelancer;
  }

  get canContactOwner(): boolean {
    const currentUser = this.authService.currentUserSnapshot();
    return !!currentUser?.id && currentUser.role === 'client' && !!this.project?.ownerId && this.project.ownerIsFreelancer && currentUser.id !== this.project.ownerId;
  }

  get canLeaveFeedback(): boolean {
    return this.canContactOwner;
  }

  get canSubmitProposal(): boolean {
    const currentUser = this.authService.currentUserSnapshot();
    return !!currentUser?.id && currentUser.role === 'freelancer' && this.project?.source === 'offer';
  }

  openOwnerProfile(): void {
    if (!this.project?.ownerId || !this.project.ownerIsFreelancer) {
      return;
    }

    void this.router.navigate(['/freelancer-profile', this.project.ownerId]);
  }

  contactOwner(): void {
    if (!this.project?.ownerId || !this.canContactOwner || this.isContactLoading) {
      return;
    }

    this.isContactLoading = true;
    this.errorMessage = '';

    this.messagesService
      .createConversation(
        this.project.ownerId,
        this.project.source === 'product' ? this.project.id : null,
      )
      .pipe(finalize(() => (this.isContactLoading = false)))
      .subscribe({
        next: ({ conversation }) => {
          void this.router.navigate(['/messages', conversation.id]);
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible de demarrer la conversation.';
        },
      });
  }

  submitFeedback(): void {
    const freelancerId = this.project?.ownerId;
    const comment = this.feedbackComment.trim();

    if (!freelancerId || !this.canLeaveFeedback || !comment || this.isSubmittingFeedback) {
      return;
    }

    this.isSubmittingFeedback = true;
    this.feedbackErrorMessage = '';

    this.freelancersService
      .createReview(freelancerId, comment)
      .pipe(finalize(() => (this.isSubmittingFeedback = false)))
      .subscribe({
        next: () => {
          this.feedbackComment = '';
        },
        error: (error: any) => {
          this.feedbackErrorMessage = error?.error?.message || "Impossible d'envoyer votre feedback.";
        },
      });
  }

  submitProposal(): void {
    const offerId = this.project?.source === 'offer' ? this.project.id : null;
    const message = this.proposalMessage.trim();
    const amount = Number(this.proposalAmount);

    if (!offerId || !this.canSubmitProposal || !message || Number.isNaN(amount) || amount < 0 || this.isSubmittingProposal) {
      return;
    }

    this.isSubmittingProposal = true;
    this.proposalErrorMessage = '';

    this.offersService
      .createProposal(offerId, { amount, message })
      .pipe(finalize(() => (this.isSubmittingProposal = false)))
      .subscribe({
        next: () => {
          this.proposalMessage = '';
          this.proposalAmount = null;
          this.loadProject(true);
        },
        error: (error: any) => {
          this.proposalErrorMessage = error?.error?.message || "Impossible d'envoyer votre proposition.";
        },
      });
  }

  private async initializePage(): Promise<void> {
    await this.authService.init();
    this.feedbackComment = '';
    this.feedbackErrorMessage = '';
    this.proposalMessage = '';
    this.proposalAmount = null;
    this.proposalErrorMessage = '';
    this.loadProject();
  }

  private loadProject(forceRefresh = false): void {
    const source = (this.route.snapshot.paramMap.get('source') || '') as ProjectSource;
    const id = this.route.snapshot.paramMap.get('id') || '';

    if (!id || (source !== 'offer' && source !== 'gig' && source !== 'link' && source !== 'product')) {
      this.errorMessage = 'Projet introuvable.';
      this.project = null;
      return;
    }

    if (source === 'link') {
      const queryMap = this.route.snapshot.queryParamMap;
      this.project = {
        id,
        source: 'link',
        title: queryMap.get('title') || 'Projet externe',
        description: queryMap.get('description') || 'Lien de portfolio externe.',
        amountLabel: 'Lien externe',
        statusLabel: 'Portfolio',
        ownerLabel: 'Source',
        ownerValue: queryMap.get('url') || 'Lien indisponible',
        ownerId: null,
        ownerIsFreelancer: false,
        createdAt: null,
        updatedAt: null,
        deadline: null,
        chips: ['Portfolio externe'],
        asideTitle: 'Type',
        asideValue: 'Reference externe',
      };
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    if (source === 'offer') {
      this.projectDetailsService
        .getOfferProject(id, forceRefresh)
        .pipe(finalize(() => (this.isLoading = false)))
        .subscribe({
          next: ({ offer }: { offer: OfferProjectDetailDto }) => {
            this.project = this.mapOfferProject(offer);
          },
          error: (error: any) => {
            this.errorMessage = error?.error?.message || 'Impossible de charger ce projet.';
            this.project = null;
          },
        });
      return;
    }

    if (source === 'product') {
      this.projectDetailsService
        .getProductProject(id, forceRefresh)
        .pipe(finalize(() => (this.isLoading = false)))
        .subscribe({
          next: ({ project }: { project: ProductProjectDetailDto }) => {
            this.project = this.mapProductProject(project);
          },
          error: (error: any) => {
            this.errorMessage = error?.error?.message || 'Impossible de charger ce projet.';
            this.project = null;
          },
        });
      return;
    }

    this.projectDetailsService
      .getGigProject(id, forceRefresh)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ project }: { project: GigProjectDetailDto }) => {
          this.project = this.mapGigProject(project);
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger ce projet.';
          this.project = null;
        },
      });
  }

  private mapOfferProject(project: OfferProjectDetailDto): ProjectDetailViewModel {
    return {
      id: project.id,
      source: 'offer',
      title: project.title,
      description: project.description,
      amountLabel: `${this.formatCurrency(project.budget)} TND`,
      statusLabel: this.formatStatus(project.status),
      ownerLabel: 'Client',
      ownerValue: project.clientName,
      ownerId: project.clientId,
      ownerIsFreelancer: false,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      deadline: project.deadline,
      chips: project.acceptedProposalId ? ['Proposition acceptee'] : [],
      asideTitle: 'Budget',
      asideValue: `${this.formatCurrency(project.budget)} TND`,
    };
  }

  private mapGigProject(project: GigProjectDetailDto): ProjectDetailViewModel {
    return {
      id: project.id,
      source: 'gig',
      title: project.title,
      description: project.description,
      amountLabel: `${this.formatCurrency(project.price)} TND`,
      statusLabel: this.formatStatus(project.status),
      ownerLabel: 'Freelance',
      ownerValue: project.freelancerName,
      ownerId: project.freelancerId,
      ownerIsFreelancer: true,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      deadline: null,
      chips: [...(project.tags || []).slice(0, 5)],
      asideTitle: 'Tarif',
      asideValue: `${this.formatCurrency(project.price)} TND`,
    };
  }

  private mapProductProject(project: ProductProjectDetailDto): ProjectDetailViewModel {
    return {
      id: project.id,
      source: 'product',
      title: project.title,
      description: project.description,
      amountLabel: `${this.formatCurrency(project.price)} TND`,
      statusLabel: this.formatStatus(project.status),
      ownerLabel: 'Vendeur',
      ownerValue: project.sellerName,
      ownerId: project.sellerId,
      ownerIsFreelancer: true,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      deadline: null,
      chips: [
        project.category,
        `Version ${project.version}`,
        project.license,
        ...(project.tags || []).slice(0, 3),
      ].filter(Boolean),
      asideTitle: 'Prix',
      asideValue: `${this.formatCurrency(project.price)} TND`,
    };
  }

  private formatCurrency(value: number): string {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(value || 0);
  }

  private formatStatus(status: string): string {
    const labels: Record<string, string> = {
      open: 'Ouverte',
      closed: 'Fermee',
      draft: 'Brouillon',
      approved: 'Approuve',
      pending: 'En attente',
      rejected: 'Refuse',
    };

    return labels[status] || status;
  }

  private getFallbackRoute(): string {
    if (this.project?.source === 'offer') {
      return '/client-profile';
    }

    if (this.project?.source === 'product') {
      return '/store';
    }

    return '/home';
  }
}
