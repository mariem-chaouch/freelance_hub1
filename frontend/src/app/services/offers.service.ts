import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface OfferDto {
  id: string;
  title: string;
  description: string;
  budget: number;
  status: string;
  deadline: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  clientId: string | null;
  clientName: string;
  proposalsCount: number;
  acceptedProposalId: string | null;
}

export interface OfferProposalDto {
  id: string;
  offerId: string | null;
  freelancerId: string | null;
  freelancerName: string;
  amount: number;
  message: string;
  status: string;
  createdAt: string | null;
  updatedAt: string | null;
}

interface OfferListResponse {
  offers: OfferDto[];
}

interface OfferResponse {
  offer: OfferDto;
}

interface OfferProposalsResponse {
  offer: OfferDto;
  proposals: OfferProposalDto[];
}

interface ProposalResponse {
  proposal: OfferProposalDto;
}

interface AcceptProposalResponse {
  offer: OfferDto;
  proposal: OfferProposalDto;
  proposals: OfferProposalDto[];
  conversationId: string;
}

interface RejectProposalResponse {
  offer: OfferDto;
  proposal: OfferProposalDto;
}

interface DeleteOfferResponse {
  message: string;
}

@Injectable({ providedIn: 'root' })
export class OffersService {
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getOffers(): Observable<OfferListResponse> {
    return this.http.get<OfferListResponse>(`${this.api}/offers`);
  }

  getMyOffers(): Observable<OfferListResponse> {
    return this.http.get<OfferListResponse>(`${this.api}/offers/mine`);
  }

  getOffer(id: string): Observable<OfferResponse> {
    return this.http.get<OfferResponse>(`${this.api}/offers/${id}`);
  }

  createOffer(payload: {
    title: string;
    description: string;
    budget: number;
    deadline: string;
    status?: string;
  }): Observable<OfferResponse> {
    return this.http.post<OfferResponse>(`${this.api}/offers`, payload);
  }

  updateOffer(
    id: string,
    payload: Partial<{
      title: string;
      description: string;
      budget: number;
      deadline: string;
      status: string;
    }>
  ): Observable<OfferResponse> {
    return this.http.patch<OfferResponse>(`${this.api}/offers/${id}`, payload);
  }

  deleteOffer(id: string): Observable<DeleteOfferResponse> {
    return this.http.delete<DeleteOfferResponse>(`${this.api}/offers/${id}`);
  }

  getOfferProposals(id: string): Observable<OfferProposalsResponse> {
    return this.http.get<OfferProposalsResponse>(`${this.api}/offers/${id}/proposals`);
  }

  createProposal(id: string, payload: { amount: number; message: string }): Observable<ProposalResponse> {
    return this.http.post<ProposalResponse>(`${this.api}/offers/${id}/proposals`, payload);
  }

  acceptProposal(offerId: string, proposalId: string): Observable<AcceptProposalResponse> {
    return this.http.post<AcceptProposalResponse>(`${this.api}/offers/${offerId}/proposals/${proposalId}/accept`, {});
  }

  rejectProposal(offerId: string, proposalId: string): Observable<RejectProposalResponse> {
    return this.http.post<RejectProposalResponse>(`${this.api}/offers/${offerId}/proposals/${proposalId}/reject`, {});
  }
}
