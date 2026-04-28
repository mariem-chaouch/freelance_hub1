import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export interface StoreProductDto {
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
  isPurchased: boolean;
  purchaseId: string | null;
  userDownloadUrl: string;
  createdAt: string | null;
  updatedAt: string | null;
}

interface ProductsResponse {
  products: StoreProductDto[];
}

interface ProductResponse {
  project: StoreProductDto;
}

export interface PurchaseDto {
  id: string;
  productId: string | null;
  productTitle: string;
  amount: number;
  downloadUrl: string;
  purchaseDate: string | null;
  fileName: string;
}

interface PurchaseResponse {
  purchase: PurchaseDto;
  product: StoreProductDto;
}

interface PurchasesResponse {
  purchases: PurchaseDto[];
}

@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getProducts(): Observable<ProductsResponse> {
    return this.getWithApiFallback<ProductsResponse>('/products');
  }

  getProduct(productId: string): Observable<ProductResponse> {
    return this.getWithApiFallback<ProductResponse>(`/products/${productId}`);
  }

  purchaseProduct(productId: string): Observable<PurchaseResponse> {
    return this.postWithApiFallback<PurchaseResponse>(`/products/${productId}/purchase`, {});
  }

  getMyPurchases(): Observable<PurchasesResponse> {
    return this.getWithApiFallback<PurchasesResponse>('/products/purchases');
  }

  getDownloadUrl(purchaseId: string): string {
    return `${this.api}/products/purchases/${purchaseId}/download`;
  }

  private getWithApiFallback<T>(path: string): Observable<T> {
    return this.requestWithApiFallback<T>('get', path);
  }

  private postWithApiFallback<T>(path: string, body: unknown): Observable<T> {
    return this.requestWithApiFallback<T>('post', path, body);
  }

  private requestWithApiFallback<T>(method: 'get' | 'post', path: string, body?: unknown): Observable<T> {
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
      const request$ = method === 'get'
        ? this.http.get<T>(endpoints[index])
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
