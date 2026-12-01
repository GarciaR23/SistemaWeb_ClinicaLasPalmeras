import {
    Component,
    ElementRef,
    HostListener,
    AfterViewInit,
    OnDestroy,
    input,
    output,
    viewChild,
} from '@angular/core';
import { Icon } from '../icono/icono';
@Component({
    selector: 'app-modal',
    styleUrl: './modal.scss',
    imports: [Icon],
    template: `<div class="modal-overlay" (click)="solicitarCierre()">
    <section
      #panel
      class="modal"
      [class.modal-wide]="wide()"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="title()"
      tabindex="-1"
      (click)="$event.stopPropagation()"
    >
      <div class="modal-head">
        <h2>{{ title() }}</h2>
        @if (closable()) {
          <button type="button" class="icon-btn" aria-label="Cerrar diálogo" (click)="solicitarCierre()">
            <app-icon name="close" />
          </button>
        }
      </div>
      <div class="modal-body"><ng-content /></div>
    </section>
  </div>`,
})

export class Modal implements AfterViewInit, OnDestroy {
    title = input('');
    wide = input(false);
    closable = input(true);
    close = output();
    panel = viewChild.required<ElementRef<HTMLElement>>('panel');
    private static abiertos: Modal[] = [];
    private static overflowOriginal = '';
    private static focoOriginal: HTMLElement | null = null;
    private registrado = false;

    ngAfterViewInit(): void {
        if (!Modal.abiertos.length) {
            Modal.overflowOriginal = document.body.style.overflow;
            Modal.focoOriginal = document.activeElement instanceof HTMLElement
                ? document.activeElement : null;
        }
        Modal.abiertos.push(this);
        this.registrado = true;
        document.body.style.overflow = 'hidden';
        this.panel().nativeElement.focus({preventScroll: true});
    }

    solicitarCierre(): void {
        if (this.closable() && Modal.abiertos.at(-1) === this) this.close.emit();
    }

    ngOnDestroy(): void {
        if (!this.registrado) return;
        this.registrado = false;
        const eraSuperior = Modal.abiertos.at(-1) === this;
        Modal.abiertos = Modal.abiertos.filter(m => m !== this);
        if (Modal.abiertos.length) {
            if (eraSuperior) Modal.abiertos.at(-1)?.panel().nativeElement.focus({preventScroll: true});
            return;
        }
        document.body.style.overflow = Modal.overflowOriginal;
        const foco = Modal.focoOriginal;
        Modal.focoOriginal = null;
        if (foco?.isConnected) foco.focus({preventScroll: true});
    }

    @HostListener('document:keydown', ['$event']) key(event: KeyboardEvent): void {
        if (Modal.abiertos.at(-1) !== this) return;
        if (event.key === 'Escape') { this.solicitarCierre(); return; }
        if (event.key !== 'Tab') return;
        const panel = this.panel().nativeElement;
        const nodes = Array.from(panel.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]',
        )).filter(n => n.getClientRects().length > 0);
        const first = nodes[0], last = nodes.at(-1);
        if (!first || !last) { event.preventDefault(); panel.focus(); return; }
        const active = document.activeElement;
        if (!nodes.includes(active as HTMLElement)) {
            event.preventDefault(); (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && active === first) {
            event.preventDefault(); last.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault(); first.focus();
        }
    }
}
