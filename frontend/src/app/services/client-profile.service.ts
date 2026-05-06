import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay, tap } from 'rxjs';
import { AuthUser } from './auth.service';
import { getPrimaryApiBase } from './api-config';

export interface ClientProfileDto {
  id: string;
  nom: string;
  prenom: string;
  full_name: string;
  email: string;
  avatarUrl: string;
  role: string;
  status: string;
  createdAt: string | null;
  updatedAt: string | null;
  stats: {
    offers: number;
    purchases: number;
    conversations: number;
  };
  recentOffers: Array<{
    id: string;
    title: string;
    description: string;
    budget: number;
    status: string;
    deadline: string | null;
    createdAt: string | null;
  }>;
  recentPurchases: Array<{
    id: string;
    productTitle: string | null;
    amount: number;
    purchaseDate: string | null;
  }>;
}

interface ClientProfileResponse {
  client: ClientProfileDto;
}

interface UpdateClientProfileResponse {
  message: string;
  user: AuthUser;
  client: ClientProfileDto;
}

@Injectable({ providedIn: 'root' })
export class ClientProfileService {
  private readonly api = getPrimaryApiBase();
  private profileCache$?: Observable<ClientProfileResponse>;

  constructor(private http: HttpClient) {}

  getMyProfile(forceRefresh = false): Observable<ClientProfileResponse> {
    if (!forceRefresh && this.profileCache$) {
      return this.profileCache$;
    }

    this.profileCache$ = this.http.get<ClientProfileResponse>(`${this.api}/clients/me`).pipe(shareReplay(1));
    return this.profileCache$;
  }

  updateMyProfile(payload: { nom: string; prenom: string; email: string }): Observable<UpdateClientProfileResponse> {
    return this.http.patch<UpdateClientProfileResponse>(`${this.api}/clients/me`, payload).pipe(
      tap(() => this.clearCache())
    );
  }

  clearCache(): void {
    this.profileCache$ = undefined;
  }
}
