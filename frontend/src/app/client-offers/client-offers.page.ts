import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { OfferDto, OfferProposalDto, OffersService } from '../services/offers.service';

@Component({
  selector: 'app-client-offers',
  templateUrl: './client-offers.page.html',
  styleUrls: ['./client-offers.page.scss'],
  standalone: false,
})
export class ClientOffersPage {
  isLoading = false;
  isSaving = false;
  isAccepting = '';
  isRejecting = '';
  loadingOfferId = '';
  errorMessage = '';
  offers: OfferDto[] = [];
  selectedOffer: OfferDto | null = null;
  selectedOfferId = '';
  selectedProposals: OfferProposalDto[] = [];
  form = {
    title: '',
    description: '',
    budget: 0,
    deadline: '',
    status: 'open',
  };

  constructor(
    private router: Router,
    private offersService: OffersService,
  ) {}

  ionViewWillEnter(): void {
    this.loadOffers();
  }

  toggleOffer(offer: OfferDto): void {
    if (this.selectedOfferId === offer.id) {
      this.selectedOfferId = '';
      this.selectedOffer = null;
      this.selectedProposals = [];
      return;
    }

    this.selectedOfferId = offer.id;
    this.selectedOffer = offer;
    this.selectedProposals = [];
    this.form = {
      title: offer.title,
      description: offer.description,
      budget: offer.budget,
      deadline: offer.deadline ? offer.deadline.slice(0, 10) : '',
      status: offer.status,
    };
    this.loadOfferWorkspace(offer.id);
  }

  openFreelancerProfile(freelancerId: string | null): void {
    if (!freelancerId) return;
    void this.router.navigate(['/freelancer-profile', freelancerId]);
  }

  saveOffer(): void {
    const offerId = this.selectedOffer?.id;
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
        next: () => {
          this.loadOffers(offerId);
          this.loadOfferWorkspace(offerId);
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || "Impossible d'enregistrer les modifications.";
        },
      });
  }

  acceptProposal(proposal: OfferProposalDto): void {
    const offerId = this.selectedOffer?.id;
    if (!offerId || !proposal.id || this.isAccepting) return;

    this.isAccepting = proposal.id;
    this.offersService
      .acceptProposal(offerId, proposal.id)
      .pipe(finalize(() => (this.isAccepting = '')))
      .subscribe({
        next: ({ offer, proposals, conversationId }) => {
          this.selectedOffer = offer;
          this.selectedProposals = proposals;
          this.form = {
            title: offer.title,
            description: offer.description,
            budget: offer.budget,
            deadline: offer.deadline ? offer.deadline.slice(0, 10) : '',
            status: offer.status,
          };
          this.loadOffers(offerId);
          void this.router.navigate(['/messages', conversationId]);
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible d accepter cette proposition.';
        },
      });
  }

  rejectProposal(proposal: OfferProposalDto): void {
    const offerId = this.selectedOffer?.id;
    if (!offerId || !proposal.id || this.isRejecting || proposal.status === 'acceptee') return;

    this.isRejecting = proposal.id;
    this.offersService
      .rejectProposal(offerId, proposal.id)
      .pipe(finalize(() => (this.isRejecting = '')))
      .subscribe({
        next: () => {
          this.loadOffers(offerId);
          this.loadOfferWorkspace(offerId);
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible de refuser cette proposition.';
        },
      });
  }

  private loadOffers(reopenOfferId = ''): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.offersService
      .getMyOffers()
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: ({ offers }) => {
          this.offers = offers;
          if (reopenOfferId) {
            const found = offers.find((offer) => offer.id === reopenOfferId);
            if (found) {
              this.selectedOffer = found;
            }
          }
        },
        error: (error: any) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger vos offres.';
          this.offers = [];
          this.selectedOffer = null;
          this.selectedOfferId = '';
          this.selectedProposals = [];
        },
      });
  }

  private loadOfferWorkspace(offerId: string): void {
    this.loadingOfferId = offerId;
    this.errorMessage = '';

    this.offersService
      .getOfferProposals(offerId)
      .pipe(finalize(() => (this.loadingOfferId = '')))
      .subscribe({
        next: ({ offer, proposals }) => {
          this.selectedOfferId = offer.id;
          this.selectedOffer = offer;
          this.selectedProposals = proposals;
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
        },
      });
  }
}
