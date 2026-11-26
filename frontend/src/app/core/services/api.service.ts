import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiMessage,
  Page,
  RoutePlannerResponse,
  TripAnalysis,
  TripTrack,
  UserSession,
} from '../models/vlts.models';

export interface ListQuery {
  page?: number;
  page_size?: number;
  sort?: string;
  q?: string;
  include_deleted?: boolean;
  [key: string]: string | number | boolean | null | undefined;
}

function formatFieldName(rawField: string): string {
  if (!rawField) {
    return 'This field';
  }
  const clean = rawField.replace(/_/g, ' ');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function humanizeValidationItem(field: string, msg: string): string {
  const label = formatFieldName(field);
  const lower = msg.toLowerCase();

  if (field === 'email' && (lower.includes('pattern') || lower.includes('valid') || lower.includes('email'))) {
    return 'Please enter a valid email address.';
  }
  if (field === 'phone' && lower.includes('pattern')) {
    return 'Please enter a valid phone number.';
  }
  if ((field === 'opening_time' || field === 'closing_time') && lower.includes('pattern')) {
    return `${label} must be in HH:MM format (e.g. 09:00).`;
  }
  if (field === 'pincode' && lower.includes('pattern')) {
    return 'Please enter a valid 6-digit pincode.';
  }
  if (lower.includes('at least 1 character') || lower.includes('field required')) {
    return `${label} is required.`;
  }
  const minMatch = msg.match(/at least (\d+) character/i);
  if (minMatch) {
    return `${label} must be at least ${minMatch[1]} characters.`;
  }
  const maxMatch = msg.match(/at most (\d+) character/i);
  if (maxMatch) {
    return `${label} must be ${maxMatch[1]} characters or fewer.`;
  }
  const geMatch = msg.match(/greater than or equal to ([\d.-]+)/i);
  if (geMatch) {
    return `${label} must be ${geMatch[1]} or greater.`;
  }
  const leMatch = msg.match(/less than or equal to ([\d.-]+)/i);
  if (leMatch) {
    return `${label} must be ${leMatch[1]} or less.`;
  }
  if (lower.includes('pattern')) {
    return `${label} format is invalid.`;
  }
  return field ? `${label}: ${msg}` : msg;
}

export function extractApiError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Unable to reach the server. Please check your connection and try again.';
    }
    if (err.status === 429) {
      return 'Too many login attempts. Please wait a few minutes and try again.';
    }
    if (err.status >= 500) {
      return 'The server encountered an issue. Please try again in a moment.';
    }
    const detail = err.error?.detail;
    if (typeof detail === 'string') {
      if (detail === 'Not authenticated or token expired') {
        return 'Your session has expired. Please sign in again.';
      }
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const messages = detail
        .map((d: { loc?: unknown[]; msg?: string }) => {
          const field = Array.isArray(d.loc) ? String(d.loc[d.loc.length - 1] ?? '') : '';
          return humanizeValidationItem(field, d.msg ?? 'Invalid value.');
        })
        .filter(Boolean);
      return Array.from(new Set(messages)).join(' ');
    }
    if (err.status === 401) {
      return 'Incorrect email or password.';
    }
    if (err.status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (err.status === 404) {
      return 'The requested item could not be found.';
    }
    return fallback;
  }
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  list<T>(resourcePath: string, query: ListQuery = {}): Observable<Page<T>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<Page<T>>(`/api/v1/${resourcePath}`, { params });
  }

  get<T>(resourcePath: string, id: number, includeDeleted = false): Observable<T> {
    const params = includeDeleted ? new HttpParams().set('include_deleted', 'true') : undefined;
    return this.http.get<T>(`/api/v1/${resourcePath}/${id}`, { params });
  }

  create<T, P = Partial<T>>(resourcePath: string, payload: P): Observable<T> {
    return this.http.post<T>(`/api/v1/${resourcePath}`, payload);
  }

  update<T, P = Partial<T>>(resourcePath: string, id: number, payload: P): Observable<T> {
    return this.http.patch<T>(`/api/v1/${resourcePath}/${id}`, payload);
  }

  remove(resourcePath: string, id: number): Observable<void> {
    return this.http.delete<void>(`/api/v1/${resourcePath}/${id}`);
  }

  restore<T>(resourcePath: string, id: number): Observable<T> {
    return this.http.post<T>(`/api/v1/${resourcePath}/${id}/restore`, {});
  }

  // ---- Specialized endpoints ----

  planRoutes(originGodownId: number, destinationGodownId: number, brief = true): Observable<RoutePlannerResponse> {
    const params = new HttpParams()
      .set('origin_godown_id', originGodownId)
      .set('destination_godown_id', destinationGodownId)
      .set('brief', String(brief));
    return this.http.get<RoutePlannerResponse>('/api/v1/route-planner/routes', { params });
  }

  getTripTrack(tripId: number, includeOutliers = false): Observable<TripTrack> {
    const params = new HttpParams().set('include_outliers', String(includeOutliers));
    return this.http.get<TripTrack>(`/api/v1/trips/${tripId}/track`, { params });
  }

  tagDeviationReason(analysisId: number, deviationReason: string | null): Observable<TripAnalysis> {
    return this.http.patch<TripAnalysis>(`/api/v1/trip-analysis/${analysisId}/deviation-reason`, {
      deviation_reason: deviationReason,
    });
  }

  resetUserPassword(userId: number, newPassword: string): Observable<ApiMessage> {
    return this.http.post<ApiMessage>(`/api/v1/users/${userId}/reset-password`, {
      new_password: newPassword,
    });
  }

  getUserSessions(userId: number): Observable<UserSession[]> {
    return this.http.get<UserSession[]>(`/api/v1/users/${userId}/sessions`);
  }

  revokeUserSessions(userId: number): Observable<void> {
    return this.http.delete<void>(`/api/v1/users/${userId}/sessions`);
  }

  health(): Observable<{ status: string }> {
    return this.http.get<{ status: string }>('/api/health');
  }
}
