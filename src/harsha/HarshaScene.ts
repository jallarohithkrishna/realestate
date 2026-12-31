import * as THREE from 'three';

const FLOOR_HEIGHT = 3.0;
const TOTAL_FLOORS = 30;
const TOWER_WIDTH = 18;
const TOWER_DEPTH = 14;

function createConcreteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3b3e45';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 45 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(15,15,18,0.35)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#222429';
  ctx.fillRect(0, 0, 1024, 256);

  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
    ctx.fillRect(0, y, 1024, 1);
  }

  ctx.strokeStyle = '#555963';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 988, 220);

  ctx.fillStyle = '#D8D6D0';
  ctx.font = '600 66px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROHITH RESIDENCES', 512, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

export class HarshaScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private towerGroup: THREE.Group;
  private floorGroups: THREE.Group[] = [];
  private blueprintMeshes: THREE.LineSegments[] = [];
  private solidMaterials: THREE.Material[] = [];
  private blueprintMaterial: THREE.ShaderMaterial;
  private redSpot: THREE.SpotLight;
  private dustPoints: THREE.Points;
  private mouseTarget = new THREE.Vector2(0, 0);
  private mouseCurrent = new THREE.Vector2(0, 0);
  private animId: number | null = null;
  private paused = false;
  private isMobile = false;
  private progress = 0;
  private blueprintAmount = 0;
  private loadProgress = 0;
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
    this.renderer.shadowMap.type = this.isMobile
      ? THREE.BasicShadowMap
      : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0b0b0c, 0.011);

    this.camera = new THREE.PerspectiveCamera(
      this.isMobile ? 52 : 42,
      container.clientWidth / container.clientHeight,
      0.2,
      400
    );
    this.camera.position.set(22, 4, 34);

    this.blueprintMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#D7261E') },
      },
      vertexShader: `
        varying float vY;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vY = wp.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform float uTime;
        uniform vec3 uColor;
        varying float vY;
        void main() {
          float pulse = 0.78 + 0.22 * sin(vY * 0.45 - uTime * 2.2);
          gl_FragColor = vec4(uColor * pulse, uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
    });

    this.towerGroup = new THREE.Group();
    this.scene.add(this.towerGroup);

    this.redSpot = new THREE.SpotLight(0xd7261e, 90, 95, Math.PI / 6, 0.55, 1.2);
    this.dustPoints = new THREE.Points();

    this.buildLights();
    this.buildGroundAndContext();
    this.buildTower();
    this.buildDust();

    window.addEventListener('resize', this.onResize);
    window.addEventListener('mousemove', this.onMouseMove);
    this.start();
  }

  private buildLights() {
    const ambient = new THREE.AmbientLight(0x20242c, 0.7);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xdbe3f0, 1.9);
    keyLight.position.set(35, 65, 28);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(this.isMobile ? 512 : 1024, this.isMobile ? 512 : 1024);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 180;
    keyLight.shadow.camera.left = -45;
    keyLight.shadow.camera.right = 45;
    keyLight.shadow.camera.top = 100;
    keyLight.shadow.camera.bottom = -10;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4b5563, 0.8);
    rimLight.position.set(-30, 25, -30);
    this.scene.add(rimLight);

    this.redSpot.position.set(-14, 18, 22);
    this.redSpot.target.position.set(0, 6, 0);
    this.scene.add(this.redSpot);
    this.scene.add(this.redSpot.target);
  }

  private buildGroundAndContext() {
    const groundGeo = new THREE.PlaneGeometry(320, 320);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0f1013,
      roughness: 0.85,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Subtle city silhouette blocks in the distance
    const cityMat = new THREE.MeshStandardMaterial({
      color: 0x121317,
      roughness: 0.9,
      metalness: 0.05,
    });
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const dist = 65 + (i % 4) * 18;
      const h = 12 + (i % 5) * 9;
      const w = 8 + (i % 3) * 4;
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), cityMat);
      block.position.set(Math.cos(angle) * dist, h / 2, Math.sin(angle) * dist);
      this.scene.add(block);
    }
  }

  private buildTower() {
    const concreteTex = createConcreteTexture();
    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      color: 0x8a8f98,
      roughness: 0.82,
      metalness: 0.08,
      transparent: true,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      roughness: 0.35,
      metalness: 0.85,
      transparent: true,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x14181f,
      roughness: 0.12,
      metalness: 0.9,
      transparent: true,
      opacity: 0.88,
    });
    const litWindowMat = new THREE.MeshStandardMaterial({
      color: 0xf2f0eb,
      emissive: new THREE.Color(0xd7261e),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      transparent: true,
    });

    this.solidMaterials.push(concreteMat, darkMetalMat, glassMat, litWindowMat);

    const slabGeo = new THREE.BoxGeometry(TOWER_WIDTH, 0.35, TOWER_DEPTH);
    const coreGeo = new THREE.BoxGeometry(TOWER_WIDTH - 1.2, FLOOR_HEIGHT - 0.35, TOWER_DEPTH - 1.2);

    for (let f = 0; f < TOTAL_FLOORS; f++) {
      const floorGroup = new THREE.Group();
      const yBase = f * FLOOR_HEIGHT;
      floorGroup.position.y = yBase;

      const slab = new THREE.Mesh(slabGeo, concreteMat);
      slab.position.y = 0.175;
      slab.castShadow = true;
      slab.receiveShadow = true;
      floorGroup.add(slab);

      const core = new THREE.Mesh(coreGeo, f === 0 ? glassMat : concreteMat);
      core.position.y = FLOOR_HEIGHT / 2;
      core.castShadow = true;
      core.receiveShadow = true;
      floorGroup.add(core);

      // Recessed window bands
      const winCount = 4;
      for (let w = 0; w < winCount; w++) {
        const wx = -TOWER_WIDTH / 2 + 2.6 + w * 4.2;
        const isLit = (f * 7 + w * 3) % 5 === 0 && f > 2;
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 1.85, 0.2),
          isLit ? litWindowMat : glassMat
        );
        win.position.set(wx, 1.55, TOWER_DEPTH / 2 - 0.5);
        floorGroup.add(win);
      }

      // Blueprint wireframe overlay for this floor
      const edges = new THREE.EdgesGeometry(slabGeo);
      const wire = new THREE.LineSegments(edges, this.blueprintMaterial);
      wire.position.y = 0.175;
      floorGroup.add(wire);
      this.blueprintMeshes.push(wire);

      const coreEdges = new THREE.EdgesGeometry(coreGeo);
      const coreWire = new THREE.LineSegments(coreEdges, this.blueprintMaterial);
      coreWire.position.y = FLOOR_HEIGHT / 2;
      floorGroup.add(coreWire);
      this.blueprintMeshes.push(coreWire);

      this.floorGroups.push(floorGroup);
      this.towerGroup.add(floorGroup);
    }

    // Embossed "HARSHA RESIDENCES" brushed metal plaque at Stop 2
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: createPlaqueTexture(),
      roughness: 0.35,
      metalness: 0.85,
      transparent: true,
    });
    this.solidMaterials.push(plaqueMat);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.6, 0.25), plaqueMat);
    plaque.position.set(0, 4.8, TOWER_DEPTH / 2 + 0.15);
    this.towerGroup.add(plaque);

    // Rooftop parapet & red beacon
    const roofY = TOTAL_FLOORS * FLOOR_HEIGHT;
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(TOWER_WIDTH + 0.4, 1.1, TOWER_DEPTH + 0.4),
      darkMetalMat
    );
    parapet.position.y = roofY + 0.55;
    this.towerGroup.add(parapet);
  }

  private buildDust() {
    const count = this.isMobile ? 120 : 280;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 45;
      positions[i * 3 + 1] = Math.random() * 98;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 45;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xf2f0eb,
      size: 0.12,
      transparent: true,
      opacity: 0.35,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  public setLoadProgress(value: number) {
    this.loadProgress = Math.max(0, Math.min(1, value));
    const visibleFloors = Math.floor(this.loadProgress * TOTAL_FLOORS);
    this.floorGroups.forEach((fg, idx) => {
      fg.visible = idx <= visibleFloors;
    });
  }

  public setScrollProgress(p: number) {
    this.progress = Math.max(0, Math.min(1, p));

    // Blueprint shader peaks around Stop 4 (0.62 - 0.80)
    let bp = 0;
    if (this.progress > 0.58 && this.progress < 0.84) {
      const mid = 0.71;
      const dist = Math.abs(this.progress - mid) / 0.13;
      bp = Math.max(0, 1 - dist);
    }
    this.blueprintAmount = bp;
    this.blueprintMaterial.uniforms.uOpacity.value = bp;

    this.solidMaterials.forEach((mat) => {
      if ('opacity' in mat) {
        (mat as THREE.MeshStandardMaterial).opacity = 1 - bp * 0.88;
      }
    });
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused && this.animId === null) {
      this.start();
    }
  }

  private onMouseMove = (e: MouseEvent) => {
    this.mouseTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
    this.mouseTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };

  private onResize = () => {
    if (!this.container) return;
    this.isMobile = window.innerWidth <= 480;
    this.camera.fov = this.isMobile ? 52 : 42;
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  };

  private start() {
    const loop = () => {
      if (this.paused) {
        this.animId = null;
        return;
      }
      this.animId = requestAnimationFrame(loop);
      const elapsed = this.clock.getElapsedTime();
      this.blueprintMaterial.uniforms.uTime.value = elapsed;

      this.mouseCurrent.lerp(this.mouseTarget, 0.05);
      this.redSpot.position.x = -14 + this.mouseCurrent.x * 5;
      this.redSpot.position.y = 18 - this.mouseCurrent.y * 3;

      this.dustPoints.rotation.y = elapsed * 0.015;

      // Continuous 5-stop camera climb from ground (y=3) to terrace (y=93)
      const p = this.progress;
      const distScale = this.isMobile ? 1.28 : 1.0;

      let camX = 20 * distScale;
      let camY = 3.5;
      let camZ = 34 * distScale;
      let lookY = 12;

      if (p < 0.25) {
        // Stop 1 -> Stop 2 (Arrival -> Material plaque close-up)
        const t = p / 0.25;
        camX = THREE.MathUtils.lerp(20 * distScale, 4 * distScale, t);
        camY = THREE.MathUtils.lerp(3.5, 5.2, t);
        camZ = THREE.MathUtils.lerp(34 * distScale, 15 * distScale, t);
        lookY = THREE.MathUtils.lerp(12, 4.8, t);
      } else if (p < 0.5) {
        // Stop 2 -> Stop 3 (Material -> Lobby entrance)
        const t = (p - 0.25) / 0.25;
        camX = THREE.MathUtils.lerp(4 * distScale, 0, t);
        camY = THREE.MathUtils.lerp(5.2, 2.2, t);
        camZ = THREE.MathUtils.lerp(15 * distScale, 11 * distScale, t);
        lookY = THREE.MathUtils.lerp(4.8, 2.5, t);
      } else if (p < 0.75) {
        // Stop 3 -> Stop 4 (Lobby -> Blueprint climb)
        const t = (p - 0.5) / 0.25;
        camX = THREE.MathUtils.lerp(0, -18 * distScale, t);
        camY = THREE.MathUtils.lerp(2.2, 52, t);
        camZ = THREE.MathUtils.lerp(11 * distScale, 28 * distScale, t);
        lookY = THREE.MathUtils.lerp(2.5, 48, t);
      } else {
        // Stop 4 -> Stop 5 (Blueprint -> Top terrace & city view)
        const t = (p - 0.75) / 0.25;
        camX = THREE.MathUtils.lerp(-18 * distScale, 14 * distScale, t);
        camY = THREE.MathUtils.lerp(52, 93.5, t);
        camZ = THREE.MathUtils.lerp(28 * distScale, 22 * distScale, t);
        lookY = THREE.MathUtils.lerp(48, 88, t);
      }

      this.camera.position.set(
        camX + this.mouseCurrent.x * 0.8,
        camY - this.mouseCurrent.y * 0.4,
        camZ
      );
      this.camera.lookAt(0, lookY, 0);

      this.renderer.render(this.scene, this.camera);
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
