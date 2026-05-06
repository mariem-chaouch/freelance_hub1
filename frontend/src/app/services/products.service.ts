import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, tap, throwError } from 'rxjs';
import { buildApiUrl, getApiBaseCandidates, getPrimaryApiBase } from './api-config';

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
  grossAmount: number;
  platformFeePercent: number;
  platformFeeAmount: number;
  sellerNetAmount: number;
  status: string;
  conversationId: string | null;
  downloadUrl: string;
  purchaseDate: string | null;
  fileName: string;
}

interface CreateProductDto {
  title: string;
  description: string;
  version: string;
  license: string;
  price: number;
  categories: string[];
  tags: string[];
  fileUrl: string;
}

interface CreatedProductResponse {
  product: StoreProductDto;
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
  private readonly api = getPrimaryApiBase();
  private readonly cacheTtlMs = 30_000;
  private productsCache$?: Observable<ProductsResponse>;
  private productsCacheExpiresAt = 0;

  constructor(private http: HttpClient) {}

  getProducts(forceRefresh = false): Observable<ProductsResponse> {
    const now = Date.now();
    if (!forceRefresh && this.productsCache$ && now < this.productsCacheExpiresAt) {
      return this.productsCache$;
    }

    this.productsCache$ = this.getWithApiFallback<ProductsResponse>('/products').pipe(shareReplay(1));
    this.productsCacheExpiresAt = now + this.cacheTtlMs;
    return this.productsCache$;
  }

  getProduct(productId: string): Observable<ProductResponse> {
    return this.getWithApiFallback<ProductResponse>(`/products/${productId}`);
  }

  purchaseProduct(productId: string): Observable<PurchaseResponse> {
    return this.postWithApiFallback<PurchaseResponse>(`/products/${productId}/purchase`, {}).pipe(
      tap(() => this.clearProductsCache())
    );
  }

  createMyProduct(product: CreateProductDto): Observable<CreatedProductResponse> {
    return this.postWithApiFallback<CreatedProductResponse>('/freelancers/me/products', product).pipe(
      tap(() => this.clearProductsCache())
    );
  }

  getMyPurchases(): Observable<PurchasesResponse> {
    return this.getWithApiFallback<PurchasesResponse>('/products/purchases');
  }

  getDownloadUrl(purchaseId: string): string {
    return `${this.api}/products/purchases/${purchaseId}/download`;
  }

  clearProductsCache(): void {
    this.productsCache$ = undefined;
    this.productsCacheExpiresAt = 0;
  }

  private getWithApiFallback<T>(path: string): Observable<T> {
    return this.requestWithApiFallback<T>('get', path);
  }

  private postWithApiFallback<T>(path: string, body: unknown): Observable<T> {
    return this.requestWithApiFallback<T>('post', path, body);
  }

  private requestWithApiFallback<T>(method: 'get' | 'post', path: string, body?: unknown): Observable<T> {
    const endpoints = getApiBaseCandidates().map((base) => buildApiUrl(base, path));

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
