import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

interface VolumeConfig {
  name: string;
  floors: number;
  width: number;
  depth: number;
  yStart: number;
  unlockStart: number;
  unlockEnd: number;
}

const FLOOR_H = 3.0;
const VOLUMES: VolumeConfig[] = [
  { name: 'The Podium', floors: 4, width: 15, depth: 12, yStart: 0, unlockStart: 0.0, unlockEnd: 0.18 },
  { name: 'Middle Floors', floors: 14, width: 11.5, depth: 9.5, yStart: 12, unlockStart: 0.26, unlockEnd: 0.50 },
  { name: 'Sky Floors', floors: 11, width: 9.6, depth: 8.2, yStart: 54, unlockStart: 0.51, unlockEnd: 0.74 },
  { name: 'The Crown', floors: 3, width: 8.0, depth: 7.0, yStart: 87, unlockStart: 0.75, unlockEnd: 0.90 },
];

function createConcreteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3a3d44';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const v = 45 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBoxLine2(w: number, h: number, d: number, color: number, linewidth: number): LineSegments2 {
  const hw = w / 2;
  const hd = d / 2;
  const pts = [
    -hw, 0, -hd,  hw, 0, -hd,
     hw, 0, -hd,  hw, 0,  hd,
     hw, 0,  hd, -hw, 0,  hd,
    -hw, 0,  hd, -hw, 0, -hd,
    -hw, h, -hd,  hw, h, -hd,
     hw, h, -hd,  hw, h,  hd,
     hw, h,  hd, -hw, h,  hd,
    -hw, h,  hd, -hw, h, -hd,
    -hw, 0, -hd, -hw, h, -hd,
     hw, 0, -hd,  hw, h, -hd,
     hw, 0,  hd,  hw, h,  hd,
    -hw, 0,  hd, -hw, h,  hd,
  ];
  const geo = new LineSegmentsGeometry();
  geo.setPositions(pts);
  const mat = new LineMaterial({
    color,
    linewidth,
    transparent: true,
    opacity: 1,
    resolution: new THREE.Vector2(window.innerWidth, window.innerHeight),
  });
  return new LineSegments2(geo, mat);
}

export class HarshaScene {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private towerRoot: THREE.Group;
  private camera: THREE.PerspectiveCamera;
  private volumeGroups: {
    group: THREE.Group;
    solidMats: THREE.MeshStandardMaterial[];
    redHalo: LineSegments2;
    whiteCore: LineSegments2;
    cfg: VolumeConfig;
  }[] = [];
  private baseLights: THREE.Mesh[] = [];
  private redSpot: THREE.SpotLight;
  private lightningLight: THREE.PointLight;
  private lightningBolt: THREE.Line;
  private nextLightningTime = 2.5;
  private lightningFlash = 0;
  private dustPoints: THREE.Points;
  private mouseTarget = new THREE.Vector2(0, 0);
  private mouseCurrent = new THREE.Vector2(0, 0);
  private animId: number | null = null;
  private paused = false;
  private isMobile = false;
  private progress = 0;
  private clock = new THREE.Clock();

  constructor(private container: HTMLElement) {
    this.isMobile = window.innerWidth <= 480;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMobile ? 1.5 : 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setClearColor(0x0b0b0c, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isMobile ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0b0b0c, 0.0085);
    this.towerRoot = new THREE.Group();
    this.scene.add(this.towerRoot);

    this.camera = new THREE.PerspectiveCamera(
      this.isMobile ? 54 : 42,
      container.clientWidth / container.clientHeight,
      0.2,
      500
    );

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      this.isMobile ? 0.35 : 0.6,
      0.4,
      0.82
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.redSpot = new THREE.SpotLight(0xd7261e, 95, 110, Math.PI / 6, 0.55, 1.2);
    this.lightningLight = new THREE.PointLight(0x9bb8ff, 0, 320, 1.2);
    this.lightningBolt = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xe6f0ff, transparent: true, opacity: 0 })
    );
    this.dustPoints = new THREE.Points();

    this.buildLights();
    this.buildEnvironment();
    this.buildTowerVolumes();
    this.buildDust();

    window.addEventListener('resize', this.onResize);
    window.addEventListener('mousemove', this.onMouseMove);
    this.start();
  }

  private buildLights() {
    this.scene.add(new THREE.AmbientLight(0x2a303c, 0.95));
    const key = new THREE.DirectionalLight(0xe6ecf5, 2.8);
    key.position.set(35, 80, 30);
    key.castShadow = true;
    key.shadow.mapSize.set(this.isMobile ? 512 : 1024, this.isMobile ? 512 : 1024);
    key.shadow.camera.near = 5;
    key.shadow.camera.far = 200;
    key.shadow.camera.left = -40;
    key.shadow.camera.right = 40;
    key.shadow.camera.top = 110;
    key.shadow.camera.bottom = -10;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x4b5563, 0.75);
    rim.position.set(-30, 30, -30);
    this.scene.add(rim);

    this.redSpot.position.set(-14, 22, 24);
    this.redSpot.target.position.set(0, 18, 0);
    this.scene.add(this.redSpot);
    this.scene.add(this.redSpot.target);

    this.lightningLight.position.set(-45, 95, -95);
    this.scene.add(this.lightningLight);
    this.scene.add(this.lightningBolt);
  }

  private buildEnvironment() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.9, metalness: 0.05 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new THREE.GridHelper(160, 40, 0x262930, 0x16181d);
    grid.position.y = 0.02;
    this.scene.add(grid);

    // Thin vertical white guide lines
    const guideMat = new THREE.LineBasicMaterial({
      color: 0xf2f0eb,
      transparent: true,
      opacity: 0.16,
    });
    const corners = [
      [-8, -6.5],
      [8, -6.5],
      [8, 6.5],
      [-8, 6.5],
    ];
    corners.forEach(([x, z]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, 0, z),
        new THREE.Vector3(x, 125, z),
      ]);
      this.scene.add(new THREE.Line(geo, guideMat));
    });

    // Faint lower-structure wireframe
    const lowerEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(17, 12, 14));
    const lowerWire = new THREE.LineSegments(
      lowerEdges,
      new THREE.LineBasicMaterial({ color: 0x8a8f98, transparent: true, opacity: 0.14 })
    );
    lowerWire.position.y = 6;
    this.scene.add(lowerWire);

    // Small white base light points that switch on one by one
    const ptGeo = new THREE.SphereGeometry(0.16, 8, 8);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const mat = new THREE.MeshBasicMaterial({ color: 0xf2f0eb, transparent: true, opacity: 0.08 });
      const pt = new THREE.Mesh(ptGeo, mat);
      pt.position.set(Math.cos(angle) * 11, 0.2, Math.sin(angle) * 9);
      this.scene.add(pt);
      this.baseLights.push(pt);
    }
  }

  private buildTowerVolumes() {
    const concreteTex = createConcreteTexture();

    VOLUMES.forEach((cfg) => {
      const group = new THREE.Group();
      group.position.y = cfg.yStart;
      const h = cfg.floors * FLOOR_H;

      const concreteMat = new THREE.MeshStandardMaterial({
        map: concreteTex,
        color: 0x8a8f98,
        roughness: 0.82,
        metalness: 0.08,
        transparent: true,
        opacity: 0,
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x12161d,
        roughness: 0.1,
        metalness: 0.9,
        transparent: true,
        opacity: 0,
      });
      const litMat = new THREE.MeshStandardMaterial({
        color: 0xf2f0eb,
        emissive: new THREE.Color(0xd7261e),
        emissiveIntensity: 1.6,
        transparent: true,
        opacity: 0,
      });

      const slabGeo = new THREE.BoxGeometry(cfg.width + 1.0, 0.32, cfg.depth + 1.0);
      const coreGeo = new THREE.BoxGeometry(cfg.width - 1.1, FLOOR_H - 0.32, cfg.depth - 1.1);
      const mullionGeo = new THREE.BoxGeometry(0.18, FLOOR_H - 0.32, 0.35);
      const sideMullionGeo = new THREE.BoxGeometry(0.35, FLOOR_H - 0.32, 0.18);
      const railFrontGeo = new THREE.BoxGeometry(cfg.width + 0.9, 0.08, 0.08);
      const railSideGeo = new THREE.BoxGeometry(0.08, 0.08, cfg.depth + 0.9);
      const metalMat = new THREE.MeshStandardMaterial({
        color: 0x1a1c20,
        roughness: 0.35,
        metalness: 0.85,
        transparent: true,
        opacity: 0,
      });
      const volumeMats = [concreteMat, glassMat, litMat, metalMat];

      for (let f = 0; f < cfg.floors; f++) {
        const fy = f * FLOOR_H;
        const slab = new THREE.Mesh(slabGeo, concreteMat);
        slab.position.y = fy + 0.16;
        slab.castShadow = true;
        slab.receiveShadow = true;
        group.add(slab);

        const core = new THREE.Mesh(coreGeo, glassMat);
        core.position.y = fy + FLOOR_H / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        group.add(core);

        // Balcony railings (front, back, left, right)
        const railY = fy + 1.15;
        const rf = new THREE.Mesh(railFrontGeo, metalMat);
        rf.position.set(0, railY, cfg.depth / 2 + 0.42);
        group.add(rf);
        const rb = new THREE.Mesh(railFrontGeo, metalMat);
        rb.position.set(0, railY, -cfg.depth / 2 - 0.42);
        group.add(rb);
        const rl = new THREE.Mesh(railSideGeo, metalMat);
        rl.position.set(-cfg.width / 2 - 0.42, railY, 0);
        group.add(rl);
        const rr = new THREE.Mesh(railSideGeo, metalMat);
        rr.position.set(cfg.width / 2 + 0.42, railY, 0);
        group.add(rr);

        // Front & back mullions
        for (let m = -2; m <= 2; m++) {
          const mx = m * (cfg.width / 5);
          const mf = new THREE.Mesh(mullionGeo, concreteMat);
          mf.position.set(mx, fy + FLOOR_H / 2, cfg.depth / 2 - 0.25);
          mf.castShadow = true;
          group.add(mf);
          const mb = new THREE.Mesh(mullionGeo, concreteMat);
          mb.position.set(mx, fy + FLOOR_H / 2, -cfg.depth / 2 + 0.25);
          mb.castShadow = true;
          group.add(mb);
        }

        // Left & right side mullions
        for (let s = -1; s <= 1; s++) {
          const sz = s * (cfg.depth / 3.5);
          const ml = new THREE.Mesh(sideMullionGeo, concreteMat);
          ml.position.set(-cfg.width / 2 + 0.25, fy + FLOOR_H / 2, sz);
          ml.castShadow = true;
          group.add(ml);
          const mr = new THREE.Mesh(sideMullionGeo, concreteMat);
          mr.position.set(cfg.width / 2 - 0.25, fy + FLOOR_H / 2, sz);
          mr.castShadow = true;
          group.add(mr);
        }

        for (let w = 0; w < 3; w++) {
          if ((f + w) % 4 === 0) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 0.2), litMat);
            win.position.set(-cfg.width / 2 + 2.5 + w * (cfg.width / 3.4), fy + 1.5, cfg.depth / 2 - 0.35);
            group.add(win);
          }
        }
      }

      const redHalo = createBoxLine2(cfg.width + 0.12, h, cfg.depth + 0.12, 0xd7261e, this.isMobile ? 2.5 : 4.5);
      const whiteCore = createBoxLine2(cfg.width + 0.04, h, cfg.depth + 0.04, 0xf2f0eb, this.isMobile ? 1.0 : 1.8);
      group.add(redHalo);
      group.add(whiteCore);

      this.towerRoot.add(group);
      this.volumeGroups.push({
        group,
        solidMats: volumeMats,
        redHalo,
        whiteCore,
        cfg,
      });
    });
  }

  private buildDust() {
    const count = this.isMobile ? 100 : 240;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 110;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xf2f0eb, size: 0.12, transparent: true, opacity: 0.3 })
    );
    this.scene.add(this.dustPoints);
  }

  public setLoadProgress(_value: number) {
    // Handled by scroll-driven volume locking
  }

  public setScrollProgress(p: number) {
    this.progress = Math.max(0, Math.min(1, p));

    this.volumeGroups.forEach(({ group, solidMats, redHalo, whiteCore, cfg }, idx) => {
      const t = idx === 0
        ? 1
        : THREE.MathUtils.clamp(
            (this.progress - cfg.unlockStart) / (cfg.unlockEnd - cfg.unlockStart),
            0,
            1
          );
      // Drop down along guide lines into place
      group.position.y = cfg.yStart + (1 - t) * 28;
      // Fill with solid concrete/glass after arriving
      const solidOpacity = idx === 0 ? 1 : THREE.MathUtils.clamp((t - 0.4) / 0.6, 0, 1);
      solidMats.forEach((m) => (m.opacity = solidOpacity));

      const edgeOpacity = t > 0.01 ? Math.max(0, 1 - solidOpacity) : 0.15;
      (redHalo.material as LineMaterial).opacity = edgeOpacity;
      (whiteCore.material as LineMaterial).opacity = edgeOpacity;
    });

    // Base light points switch on one by one
    const litCount = Math.floor(this.progress * this.baseLights.length * 1.4);
    this.baseLights.forEach((pt, i) => {
      (pt.material as THREE.MeshBasicMaterial).opacity = i <= litCount ? 0.95 : 0.08;
    });
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused && this.animId === null) this.start();
  }

  private onMouseMove = (e: MouseEvent) => {
    this.mouseTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
    this.mouseTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };

  private onResize = () => {
    if (!this.container) return;
    this.isMobile = window.innerWidth <= 480;
    this.camera.fov = this.isMobile ? 54 : 42;
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.composer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.volumeGroups.forEach(({ redHalo, whiteCore }) => {
      (redHalo.material as LineMaterial).resolution.set(window.innerWidth, window.innerHeight);
      (whiteCore.material as LineMaterial).resolution.set(window.innerWidth, window.innerHeight);
    });
  };

  private start() {
    const loop = () => {
      if (this.paused) {
        this.animId = null;
        return;
      }
      this.animId = requestAnimationFrame(loop);
      this.mouseCurrent.lerp(this.mouseTarget, 0.05);
      this.redSpot.position.x = -14 + this.mouseCurrent.x * 5;
      const elapsed = this.clock.getElapsedTime();
      this.dustPoints.rotation.y = elapsed * 0.015;

      // Distant thunderstorm lightning flashes
      if (elapsed > this.nextLightningTime) {
        this.lightningFlash = 1.0;
        this.nextLightningTime = elapsed + 3.2 + Math.random() * 4.5;
        const bx = (Math.random() - 0.5) * 140;
        const bz = -95 - Math.random() * 45;
        const pts: THREE.Vector3[] = [];
        let cx = bx;
        for (let i = 0; i <= 8; i++) {
          const cy = 135 - i * 15;
          cx += (Math.random() - 0.5) * 10;
          pts.push(new THREE.Vector3(cx, cy, bz));
        }
        this.lightningBolt.geometry.dispose();
        this.lightningBolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
        this.lightningLight.position.set(bx, 100, bz + 15);
      }
      if (this.lightningFlash > 0.01) {
        this.lightningFlash *= 0.84;
        this.lightningLight.intensity = this.lightningFlash * 18;
        (this.lightningBolt.material as THREE.LineBasicMaterial).opacity = this.lightningFlash;
      } else {
        this.lightningLight.intensity = 0;
        (this.lightningBolt.material as THREE.LineBasicMaterial).opacity = 0;
      }

      // Reverse camera: start wide outside showing the full tower, then zoom in as you scroll
      const p = this.progress;
      const dScale = this.isMobile ? 1.35 : 1.0;
      let camY = 48;
      let camZ = 155 * dScale;
      let lookY = 48;

      if (p < 0.2) {
        const t = p / 0.2;
        camY = THREE.MathUtils.lerp(48, 12, t);
        camZ = THREE.MathUtils.lerp(155 * dScale, 38 * dScale, t);
        lookY = THREE.MathUtils.lerp(48, 10, t);
      } else {
        const t = (p - 0.2) / 0.8;
        camY = THREE.MathUtils.lerp(12, 88, t);
        camZ = THREE.MathUtils.lerp(38 * dScale, 28 * dScale, t);
        lookY = THREE.MathUtils.lerp(10, 82, t);
      }

      this.towerRoot.rotation.y = p * Math.PI * 1.5 + this.clock.getElapsedTime() * 0.12;

      this.camera.position.set(this.mouseCurrent.x * 1.2, camY - this.mouseCurrent.y * 0.5, camZ);
      this.camera.lookAt(0, lookY, 0);
      this.composer.render();
    };
    this.animId = requestAnimationFrame(loop);
  }

  public dispose() {
    this.paused = true;
    if (this.animId !== null) cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
