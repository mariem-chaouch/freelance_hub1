import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, tap, throwError } from 'rxjs';
import { buildApiUrl, getApiBaseCandidates, getPrimaryApiBase } from './api-config';

export interface AdminStatDto {
  totalFreelancers: number;
  totalClients: number;
  totalServices: number;
  totalProducts: number;
  pendingFreelancers: number;
  pendingGigs: number;
  pendingProducts: number;
  openReports: number;
  categories: number;
  tags: number;
  pendingDeals: number;
  approvedDeals: number;
  platformRevenue: number;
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

export interface AdminClientDto {
  id: string;
  fullName: string;
  email: string;
  accountStatus: string;
  offersCount: number;
  purchasesCount: number;
  conversationsCount: number;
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

export interface AdminDealDto {
  id: string;
  status: string;
  title: string;
  amount: number;
  platformFeePercent: number;
  platformFeeAmount: number;
  sellerNetAmount: number;
  moderationStatus: string;
  complianceFlags: string[];
  adminReviewNote: string;
  productId: string | null;
  productTitle: string;
  clientId: string | null;
  clientName: string;
  freelancerId: string | null;
  freelancerName: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminDashboardResponse {
  stats: AdminStatDto;
  freelancers: AdminFreelancerDto[];
  clients: AdminClientDto[];
  gigs: AdminGigDto[];
  products: AdminProductDto[];
  categories: AdminCategoryDto[];
  tags: AdminTagDto[];
  reports: AdminReportDto[];
  deals: AdminDealDto[];
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = getPrimaryApiBase();
  private readonly dashboardCacheTtlMs = 30_000;
  private dashboardCache$?: Observable<AdminDashboardResponse>;
  private dashboardCacheExpiresAt = 0;

  constructor(private http: HttpClient) {}

  getDashboard(forceRefresh = false): Observable<AdminDashboardResponse> {
    const now = Date.now();
    if (!forceRefresh && this.dashboardCache$ && now < this.dashboardCacheExpiresAt) {
      return this.dashboardCache$;
    }

    this.dashboardCache$ = this.getWithApiFallback<AdminDashboardResponse>('/admin/dashboard').pipe(shareReplay(1));
    this.dashboardCacheExpiresAt = now + this.dashboardCacheTtlMs;
    return this.dashboardCache$;
  }

  updateFreelancerValidation(userId: string, validationStatus: string, accountStatus?: string) {
    return this.patchWithApiFallback<{ freelancer: AdminFreelancerDto }>(
      `/admin/freelancers/${userId}/validation`,
      { validationStatus, accountStatus }
    ).pipe(tap(() => this.clearDashboardCache()));
  }

  updateGigStatus(gigId: string, status: string) {
    return this.patchWithApiFallback<{ gig: AdminGigDto }>(`/admin/gigs/${gigId}/status`, { status }).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  updateProductStatus(productId: string, status: string) {
    return this.patchWithApiFallback<{ product: AdminProductDto }>(`/admin/products/${productId}/status`, { status }).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  createCategory(name: string, description: string) {
    return this.postWithApiFallback<{ category: AdminCategoryDto }>('/admin/categories', { name, description }).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  updateCategory(categoryId: string, name: string, description: string) {
    return this.patchWithApiFallback<{ category: AdminCategoryDto }>(`/admin/categories/${categoryId}`, { name, description }).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  deleteCategory(categoryId: string) {
    return this.deleteWithApiFallback<{ message: string }>(`/admin/categories/${categoryId}`).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  renameTag(source: string, target: string) {
    return this.patchWithApiFallback<{ updated: number; tags: AdminTagDto[] }>('/admin/tags/rename', { source, target }).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  deleteTag(tagName: string) {
    return this.deleteWithApiFallback<{ updated: number; tags: AdminTagDto[] }>(`/admin/tags/${encodeURIComponent(tagName)}`).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  updateReportStatus(reportId: string, status: string, reviewNote: string) {
    return this.patchWithApiFallback<{ report: AdminReportDto }>(`/admin/reports/${reportId}/status`, { status, reviewNote }).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  updateDealStatus(conversationId: string, status: string, reviewNote: string) {
    return this.patchWithApiFallback<{ deal: AdminDealDto }>(`/admin/deals/${conversationId}/status`, { status, reviewNote }).pipe(
      tap(() => this.clearDashboardCache())
    );
  }

  clearDashboardCache(): void {
    this.dashboardCache$ = undefined;
    this.dashboardCacheExpiresAt = 0;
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
    const endpoints = getApiBaseCandidates().map((base) => buildApiUrl(base, path));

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
