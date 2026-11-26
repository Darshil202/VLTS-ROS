import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EnumMap, RoleSlug } from '../models/vlts.models';

@Injectable({ providedIn: 'root' })
export class EnumService {
  private readonly http = inject(HttpClient);

  readonly enums = signal<EnumMap>({});
  readonly roles = signal<RoleSlug[]>([]);
  private loaded = false;

  async load(force = false): Promise<void> {
    if (this.loaded && !force) {
      return;
    }
    const [enumMap, roleList] = await Promise.all([
      firstValueFrom(this.http.get<EnumMap>('/api/v1/meta/enums')),
      firstValueFrom(this.http.get<RoleSlug[]>('/api/v1/meta/roles')),
    ]);
    this.enums.set(enumMap);
    this.roles.set(roleList);
    this.loaded = true;
  }

  options(key: string): string[] {
    return this.enums()[key] ?? [];
  }

  reset(): void {
    this.loaded = false;
    this.enums.set({});
    this.roles.set([]);
  }
}
