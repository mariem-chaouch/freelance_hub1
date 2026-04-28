import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Storage } from '@ionic/storage-angular';
import { BehaviorSubject, Observable, catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

interface AuthResponse {
  access_token: string;
  user: AuthUser;
}

interface UserResponse {
  user: AuthUser;
}

interface SignupPayload {
  email: string;
  password: string;
  full_name: string;
  role: string;
  avatar?: File | null;
}

export interface FreelancerSubscription {
  isRequired: boolean;
  status: 'trial' | 'active' | 'expired' | 'not_applicable';
  planName: string;
  monthlyPriceTnd: number;
  trialDays: number;
  renewalDays: number;
  isTrial: boolean;
  needsPayment: boolean;
  canAccessFeatures: boolean;
  daysLeft: number;
  startedAt: string | null;
  lastPaymentAt: string | null;
  trialEndsAt: string | null;
  currentPeriodEndsAt: string | null;
  accessEndsAt: string | null;
}

export interface AuthUser {
  id: string;
  nom?: string;
  prenom?: string;
  full_name?: string;
  email?: string;
  avatarUrl?: string;
  role?: string;
  status?: string;
  subscription?: FreelancerSubscription | null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private API = environment.apiUrl.replace(/\/+$/, '');
  private readonly TOKEN_KEY = 'token';
  private readonly USER_KEY = 'current_user';
  private readonly auth$ = new BehaviorSubject<boolean>(false);
  private readonly currentUser$ = new BehaviorSubject<AuthUser | null>(null);
  private ready = false;

  constructor(private http: HttpClient, private storage: Storage) {}

  async init() {
    if (this.ready) return;
    await this.storage.create();
    this.ready = true;
    const token = await this.storage.get(this.TOKEN_KEY);
    const user = await this.storage.get(this.USER_KEY);
    this.auth$.next(!!token);
    this.currentUser$.next(user || null);
  }

  authState() {
    return this.auth$.asObservable();
  }

  currentUserState() {
    return this.currentUser$.asObservable();
  }

  currentUserSnapshot(): AuthUser | null {
    return this.currentUser$.value;
  }

  login(email: string, password: string) {
    return from(this.init()).pipe(
      switchMap(() => this.postWithApiFallback<AuthResponse>('/auth/login', { email, password })),
      switchMap((res) => from(this.persistSession(res)))
    );
  }

  signup(payload: SignupPayload) {
    const body = new FormData();
    body.append('full_name', payload.full_name);
    body.append('email', payload.email);
    body.append('password', payload.password);
    body.append('role', payload.role);
    if (payload.avatar) {
      body.append('avatar', payload.avatar);
    }

    return from(this.init()).pipe(
      switchMap(() => this.postWithApiFallback<AuthResponse>('/auth/signup', body)),
      switchMap((res) => from(this.persistSession(res)))
    );
  }

  uploadAvatar(file: File) {
    const payload = new FormData();
    payload.append('avatar', file);

    return from(this.init()).pipe(
      switchMap(() => this.postWithApiFallback<UserResponse>('/auth/avatar', payload)),
      switchMap((res) => from(this.updateStoredUser(res.user)))
    );
  }

  syncCurrentUser(user: AuthUser) {
    return from(this.updateStoredUser(user));
  }

  async logout() {
    await this.init();
    await this.storage.remove(this.TOKEN_KEY);
    await this.storage.remove(this.USER_KEY);
    this.auth$.next(false);
    this.currentUser$.next(null);
  }

  async getToken(): Promise<string | null> {
    await this.init();
    return await this.storage.get(this.TOKEN_KEY);
  }

  private async persistSession(res: AuthResponse): Promise<AuthResponse> {
    await this.init();
    await this.storage.set(this.TOKEN_KEY, res.access_token);
    await this.storage.set(this.USER_KEY, res.user);
    this.auth$.next(true);
    this.currentUser$.next(res.user);
    return res;
  }

  private async updateStoredUser(user: AuthUser): Promise<UserResponse> {
    await this.init();
    const currentUser = this.currentUser$.value || {};
    const nextUser = { ...currentUser, ...user };
    await this.storage.set(this.USER_KEY, nextUser);
    this.currentUser$.next(nextUser);
    return { user: nextUser };
  }

  private postWithApiFallback<T>(path: string, body: unknown): Observable<T> {
    const tried = new Set<string>();
    const baseList = [
      this.API,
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
        if (tried.has(url)) return false;
        tried.add(url);
        return true;
      });

    const attempt = (index: number): Observable<T> => {
      return this.http.post<T>(endpoints[index], body).pipe(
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
