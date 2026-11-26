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

export function extractApiError(err: unknown, fallback = 'Request failed'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Cannot reach the API server. Ensure the backend is running on port 8000.';
    }
    const detail = err.error?.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((d: { loc?: unknown[]; msg?: string }) => {
          const field = Array.isArray(d.loc) ? d.loc.slice(1).join('.') : '';
          return field ? `${field}: ${d.msg}` : (d.msg ?? '');
        })
        .filter(Boolean)
        .join('; ');
    }
    return err.message || fallback;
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
