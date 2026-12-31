export class FrameSequenceCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private images: (HTMLImageElement | null)[];
  private totalFrames: number;
  private currentFrame = 0;
  private active = false;

  constructor(
    private container: HTMLElement,
    totalFrames = 240,
    onReady?: (available: boolean) => void
  ) {
    this.totalFrames = totalFrames;
    this.images = new Array(totalFrames).fill(null);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'absolute inset-0 h-full w-full object-cover';
    this.ctx = this.canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', this.resize);

    const folder = window.innerWidth <= 480 ? 'mobile' : 'desktop';
    const probe = new Image();
    probe.onload = () => {
      this.active = true;
      this.images[0] = probe;
      this.container.appendChild(this.canvas);
      this.drawFrame(0);
      this.preloadRemaining(folder);
      onReady?.(true);
    };
    probe.onerror = () => {
      onReady?.(false);
    };
    probe.src = `/frames/${folder}/frame_0001.webp`;
  }

  private preloadRemaining(folder: string) {
    for (let i = 1; i < this.totalFrames; i++) {
      const img = new Image();
      const idx = String(i + 1).padStart(4, '0');
      img.onload = () => {
        this.images[i] = img;
      };
      img.src = `/frames/${folder}/frame_${idx}.webp`;
    }
  }

  private resize = () => {
    this.canvas.width = this.container.clientWidth * Math.min(window.devicePixelRatio, 2);
    this.canvas.height = this.container.clientHeight * Math.min(window.devicePixelRatio, 2);
    if (this.active) this.drawFrame(this.currentFrame);
  };

  public setProgress(p: number) {
    if (!this.active) return;
    const idx = Math.min(
      this.totalFrames - 1,
      Math.max(0, Math.round(p * (this.totalFrames - 1)))
    );
    if (idx !== this.currentFrame) {
      this.currentFrame = idx;
      this.drawFrame(idx);
    }
  }

  private drawFrame(idx: number) {
    let img = this.images[idx];
    if (!img) {
      for (let i = idx - 1; i >= 0; i--) {
        if (this.images[i]) {
          img = this.images[i];
          break;
        }
      }
    }
    if (!img) return;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const scale = Math.max(cw / img.width, ch / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    this.ctx.clearRect(0, 0, cw, ch);
    this.ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  }

  public dispose() {
    window.removeEventListener('resize', this.resize);
    if (this.canvas.parentNode === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
