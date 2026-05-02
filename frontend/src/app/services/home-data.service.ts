import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, throwError } from 'rxjs';
import { buildApiUrl, getApiBaseCandidates, getPrimaryApiBase } from './api-config';

export interface HomeCategoryDto {
  id: string;
  name: string;
  description: string;
  count: number;
}

export interface HomeStatsDto {
  freelancers: number;
  clients: number;
  services: number;
  products: number;
}

export interface HomeOfferDto {
  id: string;
  title: string;
  description: string;
  budget: number;
  status: string;
  deadline: string | null;
  clientName: string;
  createdAt: string | null;
  proposalsCount: number;
}

export interface HomeProposalDto {
  id: string;
  amount: number;
  message: string;
  status: string;
  createdAt: string | null;
  freelancerName: string;
  offerTitle: string;
}

export interface HomeFeaturedFreelancerDto {
  id: string;
  fullName: string;
  bio: string;
  skills: string[];
  validationStatus: string | null;
  avatarUrl: string;
  completedProjects: number;
  gigsCount: number;
  productsCount: number;
  feedbackCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface HomeDataResponse {
  stats: HomeStatsDto;
  categories: HomeCategoryDto[];
  offers: HomeOfferDto[];
  proposals: HomeProposalDto[];
  featuredFreelancers: HomeFeaturedFreelancerDto[];
}

@Injectable({ providedIn: 'root' })
export class HomeDataService {
  private readonly api = getPrimaryApiBase();
  private readonly cacheTtlMs = 30_000;
  private cache$?: Observable<HomeDataResponse>;
  private cacheExpiresAt = 0;

  constructor(private http: HttpClient) {}

  getHomeData(forceRefresh = false): Observable<HomeDataResponse> {
    const now = Date.now();
    if (!forceRefresh && this.cache$ && now < this.cacheExpiresAt) {
      return this.cache$;
    }

    this.cache$ = this.getWithApiFallback<HomeDataResponse>('/discover/home-data').pipe(shareReplay(1));
    this.cacheExpiresAt = now + this.cacheTtlMs;
    return this.cache$;
  }

  clearCache(): void {
    this.cache$ = undefined;
    this.cacheExpiresAt = 0;
  }

  private getWithApiFallback<T>(path: string): Observable<T> {
    const endpoints = getApiBaseCandidates().map((base) => buildApiUrl(base, path));

    const attempt = (index: number): Observable<T> =>
      this.http.get<T>(endpoints[index]).pipe(
        catchError((error) => {
          const isNetworkError = error?.status === 0;
          const hasNext = index < endpoints.length - 1;
          if (isNetworkError && hasNext) {
            return attempt(index + 1);
          }
          return throwError(() => error);
        })
      );

    return attempt(0);
  }
}
