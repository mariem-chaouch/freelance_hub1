import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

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
  private readonly api = 'http://localhost:8000/freelancers';

  constructor(private http: HttpClient) {}

  getFreelancers(): Observable<FreelancerListResponse> {
    return this.http.get<FreelancerListResponse>(this.api);
  }

  getFreelancer(id: string): Observable<FreelancerResponse> {
    return this.http.get<FreelancerResponse>(`${this.api}/${id}`);
  }

  createReview(id: string, comment: string): Observable<ReviewResponse> {
    return this.http.post<ReviewResponse>(`${this.api}/${id}/reviews`, { comment });
  }
}
