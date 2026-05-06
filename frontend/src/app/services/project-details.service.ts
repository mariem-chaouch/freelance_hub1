import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { getPrimaryApiBase } from './api-config';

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
  private readonly api = getPrimaryApiBase();
  private readonly cacheTtlMs = 30_000;
  private cacheByKey = new Map<string, Observable<OfferProjectResponse | GigProjectResponse | ProductProjectResponse>>();
  private cacheExpiryByKey = new Map<string, number>();

  constructor(private http: HttpClient) {}

  getOfferProject(id: string, forceRefresh = false): Observable<OfferProjectResponse> {
    return this.getCached<OfferProjectResponse>(`offer:${id}`, forceRefresh, () =>
      this.http.get<OfferProjectResponse>(`${this.api}/offers/${id}`)
    );
  }

  getGigProject(id: string, forceRefresh = false): Observable<GigProjectResponse> {
    return this.getCached<GigProjectResponse>(`gig:${id}`, forceRefresh, () =>
      this.http.get<GigProjectResponse>(`${this.api}/freelancers/gigs/${id}`)
    );
  }

  getProductProject(id: string, forceRefresh = false): Observable<ProductProjectResponse> {
    return this.getCached<ProductProjectResponse>(`product:${id}`, forceRefresh, () =>
      this.http.get<ProductProjectResponse>(`${this.api}/products/${id}`)
    );
  }

  clearProjectCache(source: ProjectSource, id: string): void {
    const key = `${source}:${id}`;
    this.cacheByKey.delete(key);
    this.cacheExpiryByKey.delete(key);
  }

  private getCached<T extends OfferProjectResponse | GigProjectResponse | ProductProjectResponse>(
    key: string,
    forceRefresh: boolean,
    factory: () => Observable<T>
  ): Observable<T> {
    const now = Date.now();
    const cached = this.cacheByKey.get(key) as Observable<T> | undefined;
    const expiresAt = this.cacheExpiryByKey.get(key) || 0;
    if (!forceRefresh && cached && now < expiresAt) {
      return cached;
    }

    const request$ = factory().pipe(shareReplay(1));
    this.cacheByKey.set(key, request$);
    this.cacheExpiryByKey.set(key, now + this.cacheTtlMs);
    return request$;
  }
}
