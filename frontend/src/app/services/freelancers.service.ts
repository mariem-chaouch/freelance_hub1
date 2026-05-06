import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, tap, throwError } from 'rxjs';
import { buildApiUrl, getApiBaseCandidates, getPrimaryApiBase } from './api-config';
import { FreelancerSubscription } from './auth.service';

export interface FreelancerProfileDto {
  id: string;
  full_name: string;
  nom: string;
  prenom: string;
  email: string;
  avatarUrl: string;
  role: string;
  status: string;
  bio: string;
  skills: string[];
  cvUrl: string;
  portfolioLinks: string[];
  validationStatus: string | null;
  subscription?: FreelancerSubscription | null;
  stats?: {
    skills: number;
    projects: number;
    products: number;
    reviews: number;
  };
  gigs?: Array<{
    id: string;
    title: string;
    description: string;
    price: number;
    category: string;
    categories: string[];
    tags: string[];
    status: string;
    createdAt: string | null;
    updatedAt: string | null;
  }>;
  products?: Array<{
    id: string;
    title: string;
    description: string;
    version: string;
    license: string;
    price: number;
    tags: string[];
    status: string;
    createdAt: string | null;
    updatedAt: string | null;
  }>;
  reviews?: Array<{
    id: string;
    authorName?: string;
    comment: string;
    gig_id: string | null;
    product_id: string | null;
    createdAt: string | null;
  }>;
  createdAt: string | null;
  updatedAt: string | null;
}

interface FreelancerListResponse {
  freelancers: FreelancerProfileDto[];
}

interface FreelancerResponse {
  freelancer: FreelancerProfileDto;
}

interface FreelancerGigResponse {
  gig: NonNullable<FreelancerProfileDto['gigs']>[number];
}

interface ReviewResponse {
  review: {
    id: string;
    authorName: string;
    comment: string;
    gig_id: string | null;
    product_id: string | null;
    createdAt: string | null;
  };
}

@Injectable({ providedIn: 'root' })
export class FreelancersService {
  private readonly api = getPrimaryApiBase();
  private readonly listCacheTtlMs = 30_000;
  private readonly profileCacheTtlMs = 30_000;
  private freelancersCache$?: Observable<FreelancerListResponse>;
  private freelancersCacheExpiresAt = 0;
  private freelancerCacheById = new Map<string, Observable<FreelancerResponse>>();
  private freelancerCacheExpiryById = new Map<string, number>();

  constructor(private http: HttpClient) {}

  getFreelancers(forceRefresh = false): Observable<FreelancerListResponse> {
    const now = Date.now();
    if (!forceRefresh && this.freelancersCache$ && now < this.freelancersCacheExpiresAt) {
      return this.freelancersCache$;
    }

    this.freelancersCache$ = this.getWithApiFallback<FreelancerListResponse>('/freelancers').pipe(shareReplay(1));
    this.freelancersCacheExpiresAt = now + this.listCacheTtlMs;
    return this.freelancersCache$;
  }

  getFreelancer(id: string, forceRefresh = false): Observable<FreelancerResponse> {
    const now = Date.now();
    const cached = this.freelancerCacheById.get(id);
    const expiresAt = this.freelancerCacheExpiryById.get(id) || 0;
    if (!forceRefresh && cached && now < expiresAt) {
      return cached;
    }

    const request$ = this.getWithApiFallback<FreelancerResponse>(`/freelancers/${id}`).pipe(shareReplay(1));
    this.freelancerCacheById.set(id, request$);
    this.freelancerCacheExpiryById.set(id, now + this.profileCacheTtlMs);
    return request$;
  }

  createReview(id: string, comment: string): Observable<ReviewResponse> {
    return this.postWithApiFallback<ReviewResponse>(`/freelancers/${id}/reviews`, { comment }).pipe(
      tap(() => this.clearFreelancerCache(id))
    );
  }

  updateMyProfile(payload: { bio: string; skills: string[]; portfolioLinks: string[] }): Observable<FreelancerResponse> {
    return this.patchWithApiFallback<FreelancerResponse>('/freelancers/me/profile', payload).pipe(
      tap(() => this.clearAllCaches())
    );
  }

  uploadMyCv(file: File): Observable<FreelancerResponse> {
    const formData = new FormData();
    formData.append('cv', file);
    return this.postWithApiFallback<FreelancerResponse>('/freelancers/me/cv', formData).pipe(
      tap(() => this.clearAllCaches())
    );
  }

  submitMyProfile(): Observable<FreelancerResponse> {
    return this.postWithApiFallback<FreelancerResponse>('/freelancers/me/submit', {}).pipe(
      tap(() => this.clearAllCaches())
    );
  }

  renewMySubscription(): Observable<FreelancerResponse> {
    return this.postWithApiFallback<FreelancerResponse>('/freelancers/me/subscription/renew', {});
  }

  updateMyGig(
    gigId: string,
    payload: { title: string; description: string; price: number; tags: string[]; categories: string[] }
  ): Observable<FreelancerGigResponse> {
    return this.patchWithApiFallback<FreelancerGigResponse>(`/freelancers/me/gigs/${gigId}`, payload).pipe(
      tap(() => this.clearAllCaches())
    );
  }

  createMyGig(payload: { title: string; description: string; price: number; tags: string[]; categories: string[] }): Observable<FreelancerGigResponse> {
    return this.postWithApiFallback<FreelancerGigResponse>('/freelancers/me/gigs', payload).pipe(
      tap(() => this.clearAllCaches())
    );
  }

  clearFreelancerCache(id: string): void {
    this.freelancerCacheById.delete(id);
    this.freelancerCacheExpiryById.delete(id);
  }

  clearAllCaches(): void {
    this.freelancersCache$ = undefined;
    this.freelancersCacheExpiresAt = 0;
    this.freelancerCacheById.clear();
    this.freelancerCacheExpiryById.clear();
  }

  private getWithApiFallback<T>(path: string): Observable<T> {
    return this.requestWithApiFallback<T>('get', path);
  }

  private postWithApiFallback<T>(path: string, body: unknown): Observable<T> {
    return this.requestWithApiFallback<T>('post', path, body);
  }

  private patchWithApiFallback<T>(path: string, body: unknown): Observable<T> {
    return this.requestWithApiFallback<T>('patch', path, body);
  }

  private requestWithApiFallback<T>(method: 'get' | 'post' | 'patch', path: string, body?: unknown): Observable<T> {
    const endpoints = getApiBaseCandidates().map((base) => buildApiUrl(base, path));

    const attempt = (index: number): Observable<T> => {
      const request$ =
        method === 'get'
          ? this.http.get<T>(endpoints[index])
          : method === 'patch'
            ? this.http.patch<T>(endpoints[index], body)
            : this.http.post<T>(endpoints[index], body);

      return request$.pipe(
        catchError((error) => {
          const isNetworkError = error?.status === 0;
          const hasNext = index < endpoints.length - 1;
          if (isNetworkError && hasNext) {
            return attempt(index + 1);
          }
          return throwError(() => error);
        })
      );
    };

    return attempt(0);
  }
}
