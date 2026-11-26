import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { GeoJsonObject } from '../../core/models/vlts.models';

export interface MapMarker {
  lat: number;
  lon: number;
  label: string;
  color?: string;
  radius?: number;
}

export interface MapPolyline {
  coordinates: [number, number][];
  color?: string;
  weight?: number;
  opacity?: number;
}

export interface MapGeoJsonLayer {
  data: GeoJsonObject;
  color?: string;
  weight?: number;
  opacity?: number;
  bringToFront?: boolean;
  fitBounds?: boolean;
}

@Component({
  selector: 'app-leaflet-map',
  standalone: true,
  template: `<div #mapEl class="map-box" [style.height]="height"></div>`,
  styles: [
    `
      .map-box {
        width: 100%;
        border-radius: 10px;
        border: 1px solid var(--border);
        overflow: hidden;
        background: #e2e8f0;
      }
    `,
  ],
})
export class LeafletMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapEl', { static: true }) private mapEl!: ElementRef<HTMLDivElement>;

  @Input() height = '420px';
  @Input() center: [number, number] = [22.3, 72.6];
  @Input() zoom = 7;
  @Input() markers: MapMarker[] = [];
  @Input() geoJsonLayers: MapGeoJsonLayer[] = [];
  @Input() polylines: MapPolyline[] = [];

  private map?: L.Map;
  private overlayGroup = L.layerGroup();

  ngAfterViewInit(): void {
    this.map = L.map(this.mapEl.nativeElement).setView(this.center, this.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);
    this.overlayGroup.addTo(this.map);
    this.renderOverlays();
    setTimeout(() => this.map?.invalidateSize(), 50);
  }

  ngOnChanges(_changes: SimpleChanges): void {
    if (this.map) {
      this.renderOverlays();
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private renderOverlays(): void {
    if (!this.map) {
      return;
    }
    this.overlayGroup.clearLayers();
    const bounds = L.latLngBounds([]);

    for (const g of this.geoJsonLayers) {
      const layer = L.geoJSON(g.data as GeoJSON.GeoJsonObject, {
        style: {
          color: g.color ?? '#2589f5',
          weight: g.weight ?? 4,
          opacity: g.opacity ?? 0.9,
        },
      }).addTo(this.overlayGroup);
      if (g.bringToFront) {
        layer.bringToFront();
      }
      const b = layer.getBounds();
      if (b.isValid() && (g.fitBounds ?? true)) {
        bounds.extend(b);
      }
    }

    for (const p of this.polylines) {
      if (p.coordinates.length === 0) {
        continue;
      }
      const line = L.polyline(p.coordinates, {
        color: p.color ?? '#2589f5',
        weight: p.weight ?? 4,
        opacity: p.opacity ?? 0.9,
      }).addTo(this.overlayGroup);
      const b = line.getBounds();
      if (b.isValid()) {
        bounds.extend(b);
      }
    }

    for (const m of this.markers) {
      const circle = L.circleMarker([m.lat, m.lon], {
        radius: m.radius ?? 7,
        color: '#ffffff',
        weight: 2,
        fillColor: m.color ?? '#2589f5',
        fillOpacity: 0.95,
      })
        .bindTooltip(m.label)
        .addTo(this.overlayGroup);
      bounds.extend(circle.getLatLng());
    }

    if (bounds.isValid()) {
      this.map.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
    }
  }
}
