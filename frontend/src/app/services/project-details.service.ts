import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type ProjectSource = 'offer' | 'gig' | 'link' | 'product';

export interface OfferProjectDetailDto {
  id: string;
  title: string;
  description: string;
  budget: number;
  status: string;
  deadline: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  clientName: string;
  clientId: string | null;
  proposalsCount: number;
  acceptedProposalId: string | null;
}

export interface GigProjectDetailDto {
  id: string;
  title: string;
  description: string;
  price: number;
  tags: string[];
  status: string;
  createdAt: string | null;
  updatedAt: string | null;
  freelancerId: string;
  freelancerName: string;
  skills: string[];
  validationStatus: string | null;
}

export interface ProductProjectDetailDto {
  id: string;
  title: string;
  description: string;
  version: string;
  license: string;
  price: number;
  category: string;
  categories: string[];
  tags: string[];
  rating: number;
  reviewsCount: number;
  purchasesCount: number;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  image: string;
  isNew: boolean;
  isPopular: boolean;
  status: string;
  downloadUrl: string;
  createdAt: string | null;
  updatedAt: string | null;
}

interface OfferProjectResponse {
  offer: OfferProjectDetailDto;
}

interface GigProjectResponse {
  project: GigProjectDetailDto;
}

interface ProductProjectResponse {
  project: ProductProjectDetailDto;
}

@Injectable({ providedIn: 'root' })
export class ProjectDetailsService {
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getOfferProject(id: string): Observable<OfferProjectResponse> {
    return this.http.get<OfferProjectResponse>(`${this.api}/offers/${id}`);
  }

  getGigProject(id: string): Observable<GigProjectResponse> {
    return this.http.get<GigProjectResponse>(`${this.api}/freelancers/gigs/${id}`);
  }

  getProductProject(id: string): Observable<ProductProjectResponse> {
    return this.http.get<ProductProjectResponse>(`${this.api}/products/${id}`);
  }
}
