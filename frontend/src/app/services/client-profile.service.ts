import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthUser } from './auth.service';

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
  private readonly api = environment.apiUrl.replace(/\/+$/, '');

  constructor(private http: HttpClient) {}

  getMyProfile(): Observable<ClientProfileResponse> {
    return this.http.get<ClientProfileResponse>(`${this.api}/clients/me`);
  }

  updateMyProfile(payload: { nom: string; prenom: string; email: string }): Observable<UpdateClientProfileResponse> {
    return this.http.patch<UpdateClientProfileResponse>(`${this.api}/clients/me`, payload);
  }
}
