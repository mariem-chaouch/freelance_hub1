import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AdminStatDto {
  pendingFreelancers: number;
  pendingGigs: number;
  pendingProducts: number;
  openReports: number;
  categories: number;
  tags: number;
}

export interface AdminFreelancerDto {
  id: string;
  fullName: string;
  email: string;
  accountStatus: string;
  validationStatus: string;
  skills: string[];
  bio: string;
  gigsCount: number;
  productsCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminGigDto {
  id: string;
  title: string;
  description: string;
  price: number;
  status: string;
  tags: string[];
  categories: string[];
  freelancerId: string | null;
  freelancerName: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminProductDto {
  id: string;
  title: string;
  description: string;
  price: number;
  version: string;
  license: string;
  status: string;
  tags: string[];
  categories: string[];
  freelancerId: string | null;
  freelancerName: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminCategoryDto {
  id: string;
  name: string;
  description: string;
  gigsCount: number;
  productsCount: number;
  usageCount: number;
}

export interface AdminTagDto {
  name: string;
  usageCount: number;
}

export interface AdminReportDto {
  id: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  reason: string;
  status: string;
  reviewNote: string;
  reporterName: string;
  reviewedBy: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminDashboardResponse {
  stats: AdminStatDto;
  freelancers: AdminFreelancerDto[];
  gigs: AdminGigDto[];
  products: AdminProductDto[];
  categories: AdminCategoryDto[];
  tags: AdminTagDto[];
  reports: AdminReportDto[];
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getDashboard(): Observable<AdminDashboardResponse> {
    return this.getWithApiFallback<AdminDashboardResponse>('/admin/dashboard');
  }

  updateFreelancerValidation(userId: string, validationStatus: string, accountStatus?: string) {
    return this.patchWithApiFallback<{ freelancer: AdminFreelancerDto }>(
      `/admin/freelancers/${userId}/validation`,
      { validationStatus, accountStatus }
    );
  }

  updateGigStatus(gigId: string, status: string) {
    return this.patchWithApiFallback<{ gig: AdminGigDto }>(`/admin/gigs/${gigId}/status`, { status });
  }

  updateProductStatus(productId: string, status: string) {
    return this.patchWithApiFallback<{ product: AdminProductDto }>(`/admin/products/${productId}/status`, { status });
  }

  createCategory(name: string, description: string) {
    return this.postWithApiFallback<{ category: AdminCategoryDto }>('/admin/categories', { name, description });
  }

  updateCategory(categoryId: string, name: string, description: string) {
    return this.patchWithApiFallback<{ category: AdminCategoryDto }>(`/admin/categories/${categoryId}`, { name, description });
  }

  deleteCategory(categoryId: string) {
    return this.deleteWithApiFallback<{ message: string }>(`/admin/categories/${categoryId}`);
  }

  renameTag(source: string, target: string) {
    return this.patchWithApiFallback<{ updated: number; tags: AdminTagDto[] }>('/admin/tags/rename', { source, target });
  }

  deleteTag(tagName: string) {
    return this.deleteWithApiFallback<{ updated: number; tags: AdminTagDto[] }>(`/admin/tags/${encodeURIComponent(tagName)}`);
  }

  updateReportStatus(reportId: string, status: string, reviewNote: string) {
    return this.patchWithApiFallback<{ report: AdminReportDto }>(`/admin/reports/${reportId}/status`, { status, reviewNote });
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

  private deleteWithApiFallback<T>(path: string): Observable<T> {
    return this.requestWithApiFallback<T>('delete', path);
  }

  private requestWithApiFallback<T>(method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: unknown): Observable<T> {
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
          : method === 'post'
            ? this.http.post<T>(endpoints[index], body)
            : method === 'delete'
              ? this.http.delete<T>(endpoints[index])
            : this.http.patch<T>(endpoints[index], body);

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
