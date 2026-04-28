import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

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
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getHomeData(): Observable<HomeDataResponse> {
    return this.getWithApiFallback<HomeDataResponse>('/discover/home-data');
  }

  private getWithApiFallback<T>(path: string): Observable<T> {
    const tried = new Set<string>();
    const baseList = [
      this.api,
      'http://localhost:8000',
      'http://127.0.0.1:8000',
      'http://10.0.2.2:8000',
    ];

    const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
    if (currentHost && currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
      baseList.push(`http://${currentHost}:8000`);
    }

    const endpoints = baseList
      .map((base) => `${base.replace(/\/+$/, '')}${path}`)
      .filter((url) => {
        if (tried.has(url)) {
          return false;
        }
        tried.add(url);
        return true;
      });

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
