import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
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
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getFreelancers(): Observable<FreelancerListResponse> {
    return this.getWithApiFallback<FreelancerListResponse>('/freelancers');
  }

  getFreelancer(id: string): Observable<FreelancerResponse> {
    return this.getWithApiFallback<FreelancerResponse>(`/freelancers/${id}`);
  }

  createReview(id: string, comment: string): Observable<ReviewResponse> {
    return this.postWithApiFallback<ReviewResponse>(`/freelancers/${id}/reviews`, { comment });
  }

  updateMyProfile(payload: { bio: string; skills: string[]; portfolioLinks: string[] }): Observable<FreelancerResponse> {
    return this.patchWithApiFallback<FreelancerResponse>('/freelancers/me/profile', payload);
  }

  uploadMyCv(file: File): Observable<FreelancerResponse> {
    const formData = new FormData();
    formData.append('cv', file);
    return this.postWithApiFallback<FreelancerResponse>('/freelancers/me/cv', formData);
  }

  submitMyProfile(): Observable<FreelancerResponse> {
    return this.postWithApiFallback<FreelancerResponse>('/freelancers/me/submit', {});
  }

  renewMySubscription(): Observable<FreelancerResponse> {
    return this.postWithApiFallback<FreelancerResponse>('/freelancers/me/subscription/renew', {});
  }

  updateMyGig(
    gigId: string,
    payload: { title: string; description: string; price: number; tags: string[]; categories: string[] }
  ): Observable<FreelancerGigResponse> {
    return this.patchWithApiFallback<FreelancerGigResponse>(`/freelancers/me/gigs/${gigId}`, payload);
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
