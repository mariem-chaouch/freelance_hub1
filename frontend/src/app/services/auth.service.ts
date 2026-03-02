import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Storage } from '@ionic/storage-angular';
import { BehaviorSubject, from, switchMap } from 'rxjs';

interface AuthResponse {
  access_token: string;
}

interface SignupPayload {
  email: string;
  password: string;
  full_name: string;
  role: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private API = 'http://localhost:8000';
  private readonly TOKEN_KEY = 'token';
  private readonly auth$ = new BehaviorSubject<boolean>(false);
  private ready = false;

  constructor(private http: HttpClient, private storage: Storage) {}

  async init() {
    if (this.ready) return;
    await this.storage.create();
    this.ready = true;
    const token = await this.storage.get(this.TOKEN_KEY);
    this.auth$.next(!!token);
  }

  authState() {
    return this.auth$.asObservable();
  }

  login(email: string, password: string) {
    return this.http
      .post<AuthResponse>(`${this.API}/auth/login`, { email, password })
      .pipe(switchMap((res) => from(this.persistSession(res))));
  }

  signup(payload: SignupPayload) {
    return this.http
      .post<AuthResponse>(`${this.API}/auth/signup`, payload)
      .pipe(switchMap((res) => from(this.persistSession(res))));
  }

  async logout() {
    await this.storage.remove(this.TOKEN_KEY);
    this.auth$.next(false);
  }

  async getToken(): Promise<string | null> {
    return await this.storage.get(this.TOKEN_KEY);
  }

  private async persistSession(res: AuthResponse): Promise<AuthResponse> {
    await this.storage.set(this.TOKEN_KEY, res.access_token);
    this.auth$.next(true);
    return res;
  }
}
