import { Injectable } from '@angular/core';
import gsap from 'gsap';

@Injectable({ providedIn: 'root' })
export class MotionService {
  private prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  animateShellEnter(sidebar: HTMLElement | undefined, topbar: HTMLElement | undefined): gsap.Context | null {
    if (this.prefersReducedMotion() || (!sidebar && !topbar)) {
      return null;
    }
    return gsap.context(() => {
      if (sidebar) {
        const navItems = sidebar.querySelectorAll('.brand, .nav-link');
        if (navItems.length > 0) {
          gsap.from(navItems, {
            x: -14,
            opacity: 0,
            duration: 0.38,
            stagger: 0.03,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        }
      }
      if (topbar) {
        gsap.from(topbar, {
          y: -10,
          opacity: 0,
          duration: 0.35,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
    });
  }

  animatePageEnter(container: HTMLElement | undefined): gsap.Context | null {
    if (this.prefersReducedMotion() || !container) {
      return null;
    }
    return gsap.context(() => {
      const header = container.querySelector('.page-header');
      const cards = container.querySelectorAll('.card, .summary-strip > .card');
      const targets = container.querySelectorAll('.detail-grid > .card, .grid-two > .card');

      if (header) {
        gsap.from(header, {
          y: 14,
          opacity: 0,
          duration: 0.38,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }

      const blocks = cards.length > 0 ? cards : targets;
      if (blocks.length > 0) {
        gsap.from(blocks, {
          y: 18,
          opacity: 0,
          duration: 0.44,
          stagger: 0.045,
          delay: 0.04,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
    }, container);
  }

  animateDropdown(dropdown: HTMLElement | undefined): void {
    if (this.prefersReducedMotion() || !dropdown) {
      return;
    }
    gsap.fromTo(
      dropdown,
      { y: -8, scale: 0.97, opacity: 0, transformOrigin: 'top right' },
      { y: 0, scale: 1, opacity: 1, duration: 0.22, ease: 'power3.out', clearProps: 'transform,opacity' },
    );
  }

  animateLoginEntrance(formPane: HTMLElement | undefined, visualPane: HTMLElement | undefined): gsap.Context | null {
    if (this.prefersReducedMotion() || !formPane) {
      return null;
    }
    return gsap.context(() => {
      const items = formPane.querySelectorAll('.brand, .heading, .field-group, .submit-btn, .demo-section');
      if (items.length > 0) {
        gsap.from(items, {
          y: 16,
          opacity: 0,
          duration: 0.48,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
      if (visualPane) {
        gsap.from(visualPane, {
          scale: 0.97,
          opacity: 0,
          duration: 0.65,
          delay: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
    });
  }

  animateLaunchOverlay(overlay: HTMLElement | undefined, onComplete: () => void): gsap.core.Timeline | null {
    if (this.prefersReducedMotion() || !overlay) {
      onComplete();
      return null;
    }

    const tl = gsap.timeline({ onComplete });
    const topWing = overlay.querySelector('.wing-top');
    const bottomWing = overlay.querySelector('.wing-bottom');
    const dot = overlay.querySelector('.wing-dot');
    const halo = overlay.querySelector('.launch-halo');
    const title = overlay.querySelector('.launch-title');
    const bar = overlay.querySelector('.launch-bar');

    tl.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' })
      .fromTo(
        topWing,
        { x: -12, y: -10, opacity: 0 },
        { x: 0, y: 0, opacity: 1, duration: 0.44, ease: 'power4.out' },
        0.06,
      )
      .fromTo(
        bottomWing,
        { x: 12, y: 10, opacity: 0 },
        { x: 0, y: 0, opacity: 1, duration: 0.44, ease: 'power4.out' },
        0.12,
      )
      .fromTo(
        dot,
        { scale: 0, opacity: 0, transformOrigin: '50% 50%' },
        { scale: 1, opacity: 1, duration: 0.34, ease: 'back.out(2.2)' },
        0.38,
      )
      .fromTo(
        halo,
        { scale: 0.65, opacity: 0.75 },
        { scale: 1.65, opacity: 0, duration: 0.65, ease: 'power2.out' },
        0.34,
      )
      .fromTo(
        title,
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.36, ease: 'power3.out' },
        0.22,
      )
      .fromTo(
        bar,
        { scaleX: 0, transformOrigin: 'left center' },
        { scaleX: 1, duration: 0.8, ease: 'power2.inOut' },
        0.12,
      );

    return tl;
  }
}
