import { colunas } from '../../infrastructure/leitura-pdf';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  signal,
} from '@angular/core';
import {
  getDocument,
  GlobalWorkerOptions,
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  TextLayer,
} from 'pdfjs-dist/legacy/build/pdf.mjs';

@Component({
  standalone: true,
  selector: 'app-documento',
  template: ` <div class="tools">
      <button (click)="pageTo(page - 1)" [disabled]="page <= 1">‹ Anterior</button>
      <span>{{ page }} / {{ pdf?.numPages || '…' }}</span>
      <button (click)="pageTo(page + 1)" [disabled]="!pdf || page >= pdf.numPages">Próxima ›</button>
      <button (click)="zoom = zoom - 25" [disabled]="zoom <= 75">−</button>{{ zoom }}%
      <button (click)="zoom = zoom + 25" [disabled]="zoom >= 250">+</button>
      <button (click)="pageTo(pdf!.numPages)" [disabled]="!pdf">Última página</button>
      <button [class.active]="crop" (click)="crop = !crop; rect = null">
        {{ crop ? 'Cancelar recorte' : 'Recortar' }}
      </button>
      @if (rect && !start) {
        <button (click)="attach()">Anexar recorte</button>
      }
    </div>
    <small>{{
      notice() ||
        (crop ? 'Arraste sobre a figura e confirme o recorte.' : 'Selecione um trecho para enviar ao editor.')
    }}</small>
    <div class="scroll">
      <div class="paper" [style.width.%]="zoom">
        <div #surface></div>
        @if (crop) {
          <div
            class="mask"
            (pointerdown)="begin($event)"
            (pointermove)="move($event)"
            (pointerup)="start = null"
            (pointercancel)="start = null; rect = null"
          >
            @if (rect) {
              <div
                class="box"
                [style.left.%]="rect.x * 100"
                [style.top.%]="rect.y * 100"
                [style.width.%]="rect.w * 100"
                [style.height.%]="rect.h * 100"
              ></div>
            }
          </div>
        }
      </div>
    </div>`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        background: #e9eef5;
        padding: 10px;
      }
      .tools {
        display: flex;
        gap: 5px;
        align-items: center;
        flex-wrap: wrap;
        font-size: 13px;
      }
      button {
        border: 1px solid #ced9e6;
        padding: 6px 9px;
        background: white;
        border-radius: 6px;
        color: #154784;
      }
      button:hover,
      .active {
        background: #165fcd;
        color: white;
      }
      button:disabled {
        opacity: 0.45;
      }
      small {
        display: block;
        margin: 8px 0;
        color: #415571;
      }
      .scroll {
        overflow: auto;
        max-height: calc(100vh - 315px);
        min-height: 280px;
      }
      .paper {
        position: relative;
        background: white;
        overflow: hidden;
      }
      .mask,
      .box {
        position: absolute;
        inset: 0;
        touch-action: none;
        cursor: crosshair;
      }
      .box {
        border: 2px solid #085bde;
        background: #096af52b;
        pointer-events: none;
      }
      :host ::ng-deep canvas {
        display: block;
        width: 100%;
      }
      :host ::ng-deep .pdfText {
        position: absolute;
        inset: 0;
        transform-origin: 0 0;
        line-height: 1;
        text-align: left;
        --min-font-size: 1;
        --text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size));
      }
      :host ::ng-deep .pdfText :is(span, br) {
        position: absolute;
        white-space: pre;
        color: transparent;
        cursor: text;
        transform-origin: 0 0;
        font-size: calc(var(--text-scale-factor) * var(--font-height));
        transform: rotate(var(--rotate, 0deg)) scaleX(var(--scale-x, 1)) scale(calc(1 / var(--min-font-size)));
      }
      :host ::ng-deep .pdfText span::selection {
        color: transparent;
        background: #136ff453;
      }
    `,
  ],
})
export class DocumentoComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) file!: Blob;
  @Input() page = 1;
  @Output() pageChange = new EventEmitter<number>();
  @Output() image = new EventEmitter<Blob>();
  @ViewChild('surface') surface!: ElementRef<HTMLElement>;
  pdf?: PDFDocumentProxy;
  private task?: PDFDocumentLoadingTask;
  private observer?: ResizeObserver;
  private version = 0;
  zoom = 100;
  notice = signal('Abrindo documento…');
  crop = false;
  start: { x: number; y: number } | null = null;
  rect: { x: number; y: number; w: number; h: number } | null = null;

  async ngAfterViewInit() {
    try {
      GlobalWorkerOptions.workerSrc = new URL('assets/pdf/pdf.worker.min.mjs', document.baseURI).href;
      const data = await this.file.arrayBuffer();
      if (this.version) return;
      this.task = getDocument({ data });
      this.pdf = await this.task.promise;
      await this.pageTo(this.page);
    } catch {
      this.notice.set('Não foi possível abrir o PDF. Confira se o arquivo tem senha.');
    }
  }

  async pageTo(n: number) {
    if (!this.pdf || n < 1 || n > this.pdf.numPages) return;
    const version = ++this.version;
    this.page = n;
    this.pageChange.emit(n);
    this.crop = false;
    this.rect = this.start = null;
    this.notice.set('Carregando página…');
    const host = this.surface.nativeElement;
    this.observer?.disconnect();
    host.replaceChildren();
    try {
      const page = await this.pdf.getPage(n);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2, 2800 / Math.max(size.width, size.height)) });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const layer = document.createElement('div');
      layer.className = 'pdfText';
      layer.style.setProperty('--total-scale-factor', String(viewport.scale * viewport.userUnit));
      const text = new TextLayer({ container: layer, viewport, textContentSource: page.streamTextContent() });
      await Promise.all([page.render({ canvas, viewport }).promise, text.render()]);
      if (version !== this.version) return;
      host.replaceChildren(canvas, layer);
      layer.style.width = viewport.width + 'px';
      layer.style.height = viewport.height + 'px';
      this.observer = new ResizeObserver(
        () => (layer.style.transform = 'scale(' + host.clientWidth / viewport.width + ')'),
      );
      this.observer.observe(host);
      host.parentElement!.parentElement!.scrollTo(0, 0);
      this.notice.set(
        layer.textContent?.trim() ? '' : 'Página sem texto selecionável. Use “Ler PDF inteiro” com OCR ou recorte uma imagem.',
      );
    } catch {
      if (version === this.version) this.notice.set('Falha ao ler esta página.');
    }
  }

  async textoPagina(numero: number, duas = false) {
    if (!this.pdf) throw new Error('PDF indisponível');
    const pagina = await this.pdf.getPage(numero);
    const { items } = await pagina.getTextContent();
    if (duas) {
      const viewport = pagina.getViewport({ scale: 1 });
      return colunas(items.flatMap(item => {
        if (!('str' in item)) return [];
        const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        return [{ x, y, texto: item.str, largura: item.width }];
      }), viewport.width);
    }
    return items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('');
  }

  selected() {
    const s = window.getSelection();
    return s &&
      this.surface.nativeElement.contains(s.anchorNode) &&
      this.surface.nativeElement.contains(s.focusNode)
      ? s.toString().trim()
      : '';
  }

  private point(e: PointerEvent) {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    return { x: clamp((e.clientX - b.left) / b.width), y: clamp((e.clientY - b.top) / b.height) };
  }
  begin(e: PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.start = this.point(e);
    this.rect = null;
  }
  move(e: PointerEvent) {
    if (!this.start) return;
    const { x, y } = this.point(e),
      a = this.start;
    this.rect = { x: Math.min(a.x, x), y: Math.min(a.y, y), w: Math.abs(x - a.x), h: Math.abs(y - a.y) };
  }
  attach() {
    const source = this.surface.nativeElement.querySelector('canvas'),
      r = this.rect;
    if (!source || !r) return;
    const c = document.createElement('canvas');
    c.width = r.w * source.width;
    c.height = r.h * source.height;
    if (!c.width || !c.height) return;
    c.getContext('2d')!.drawImage(source, -r.x * source.width, -r.y * source.height);
    const data = c.toDataURL('image/png').split(',')[1];
    this.image.emit(new Blob([Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))], { type: 'image/png' }));
    this.crop = false;
    this.rect = null;
  }
  ngOnDestroy() {
    this.version++;
    this.observer?.disconnect();
    void this.task?.destroy();
  }
}
