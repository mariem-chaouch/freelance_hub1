import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface FreelancerProfileDto {
  id: string;
  full_name: string;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  status: string;
  bio: string;
  skills: string[];
  cvUrl: string;
  portfolioLinks: string[];
  validationStatus: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface FreelancerListResponse {
  freelancers: FreelancerProfileDto[];
}

interface FreelancerResponse {
  freelancer: FreelancerProfileDto;
}

@Injectable({ providedIn: 'root' })
export class FreelancersService {
  private readonly api = 'http://localhost:8000/freelancers';

  constructor(private http: HttpClient) {}

  getFreelancers(): Observable<FreelancerListResponse> {
    return this.http.get<FreelancerListResponse>(this.api);
  }

  getFreelancer(id: string): Observable<FreelancerResponse> {
    return this.http.get<FreelancerResponse>(`${this.api}/${id}`);
  }
}
