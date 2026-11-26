import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-skeleton-table',
  standalone: true,
  template: `
    <div class="sk-table" aria-busy="true" aria-label="Loading data">
      <div class="sk-head">
        @for (c of colIndices(); track c) {
          <div class="skeleton sk-head-cell"></div>
        }
      </div>
      @for (r of rowIndices(); track r) {
        <div class="sk-row">
          @for (c of colIndices(); track c) {
            <div class="skeleton sk-cell" [style.width.%]="c === 0 ? 55 : c % 2 === 0 ? 78 : 65"></div>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      .sk-table {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .sk-head,
      .sk-row {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
        gap: 14px;
        align-items: center;
        padding: 12px;
      }
      .sk-head {
        background: var(--surface-alt);
        border-bottom: 1px solid var(--border);
        border-radius: 8px 8px 0 0;
      }
      .sk-row {
        border-bottom: 1px solid var(--border);
      }
      .sk-head-cell {
        height: 10px;
        width: 60%;
      }
      .sk-cell {
        height: 14px;
      }
    `,
  ],
})
export class SkeletonTableComponent {
  @Input() rows = 5;
  @Input() cols = 6;

  rowIndices(): number[] {
    return Array.from({ length: this.rows }, (_, i) => i);
  }

  colIndices(): number[] {
    return Array.from({ length: this.cols }, (_, i) => i);
  }
}
