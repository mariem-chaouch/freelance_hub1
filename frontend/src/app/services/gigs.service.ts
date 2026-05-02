import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, throwError } from 'rxjs';
import { buildApiUrl, getApiBaseCandidates, getPrimaryApiBase } from './api-config';

export interface GigDto {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  categories: string[];
  tags: string[];
  rating: number;
  reviewsCount: number;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  image: string;
  isNew: boolean;
  isPopular: boolean;
  status: string;
  deliveryTime: string;
  createdAt: string | null;
  updatedAt: string | null;
}

interface GigsResponse {
  gigs: GigDto[];
}

@Injectable({ providedIn: 'root' })
export class GigsService {
  private readonly api = getPrimaryApiBase();
  private readonly cacheTtlMs = 30_000;
  private cache$?: Observable<GigsResponse>;
  private cacheExpiresAt = 0;

  constructor(private http: HttpClient) {}

  getGigs(forceRefresh = false): Observable<GigsResponse> {
    const now = Date.now();
    if (!forceRefresh && this.cache$ && now < this.cacheExpiresAt) {
      return this.cache$;
    }

    this.cache$ = this.getWithApiFallback<GigsResponse>('/gigs').pipe(shareReplay(1));
    this.cacheExpiresAt = now + this.cacheTtlMs;
    return this.cache$;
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
