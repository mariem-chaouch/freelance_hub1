import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { OfferDto, OfferProposalDto, OffersService } from '../services/offers.service';

@Component({
  selector: 'app-client-offer-detail',
  templateUrl: './client-offer-detail.page.html',
  styleUrls: ['./client-offer-detail.page.scss'],
  standalone: false,
})
export class ClientOfferDetailPage {
  isLoading = false;
  isSaving = false;
  isAccepting = '';
  isRejecting = '';
  errorMessage = '';
  offer: OfferDto | null = null;
  proposals: OfferProposalDto[] = [];
  form = {
    title: '',
    description: '',
    budget: 0,
    deadline: '',
    status: 'open',
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private offersService: OffersService,
  ) {}

  ionViewWillEnter(): void {
    this.loadWorkspace();
  }

  openFreelancerProfile(freelancerId: string | null): void {
    if (!freelancerId) return;
    void this.router.navigate(['/freelancer-profile', freelancerId]);
  }

  saveOffer(): void {
    const offerId = this.offer?.id;
    if (!offerId || this.isSaving) return;

    this.isSaving = true;
    this.offersService
      .updateOffer(offerId, {
        title: this.form.title,
        description: this.form.description,
        budget: this.form.budget,
        deadline: this.form.deadline,
        status: this.form.status,
      })
      .pipe(finalize(() => (this.isSaving = false)))
      .subscribe({
        next: () => this.loadWorkspace(),
        error: (error: any) => {
          this.errorMessage = error?.error?.message || "Impossible d'enregistrer les modifications.";
        },
      });
  }

  acceptProposal(proposal: OfferProposalDto): void {
    if (!this.offer?.id || !proposal.id || this.isAccepting) return;

    this.isAccepting = proposal.id;
    this.offersService
      .acceptProposal(this.offer.id, proposal.id)
      .pipe(finalize(() => (this.isAccepting = '')))
      .subscribe({
        next: ({ offer, proposals, conversationId }) => {
          this.offer = offer;
          this.proposals = proposals;
          this.form = {
            title: offer.title,
            description: offer.description,
            budget: offer.budget,
            deadline: offer.deadline ? offer.deadline.slice(0, 10) : '',
            status: offer.status,
          };
          void this.router.navigate(['/messages', conversationId]);
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible d accepter cette proposition.';
        },
      });
  }

  rejectProposal(proposal: OfferProposalDto): void {
    if (!this.offer?.id || !proposal.id || this.isRejecting || proposal.status === 'acceptee') return;

    this.isRejecting = proposal.id;
    this.offersService
      .rejectProposal(this.offer.id, proposal.id)
      .pipe(finalize(() => (this.isRejecting = '')))
      .subscribe({
        next: () => {
          this.loadWorkspace();
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible de refuser cette proposition.';
        },
      });
  }

  private loadWorkspace(): void {
    const offerId = this.route.snapshot.paramMap.get('id') || '';
    if (!offerId) {
      this.errorMessage = 'Offre introuvable.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.offersService
      .getOfferProposals(offerId)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ offer, proposals }) => {
          this.offer = offer;
          this.proposals = proposals;
          this.form = {
            title: offer.title,
            description: offer.description,
            budget: offer.budget,
            deadline: offer.deadline ? offer.deadline.slice(0, 10) : '',
            status: offer.status,
          };
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger cette offre.';
          this.offer = null;
          this.proposals = [];
        },
      });
  }
}
