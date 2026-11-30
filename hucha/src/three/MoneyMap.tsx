// Mapa del dinero: los ingresos arriba, tú en el centro, los gastos abajo. Esferas en 3D unidas por
// conductos por los que «corre» el dinero. La escena la pinta three.js; los iconos, los nombres y los
// botones son HTML colocado encima, así que se pueden tocar, leer con lector de pantalla y siguen el tema.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry,
  DirectionalLight, Fog, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending, PerspectiveCamera, Points,
  PointsMaterial, Quaternion, Scene, SphereGeometry, Sprite, SpriteMaterial, Vector3, WebGLRenderer,
} from 'three';
import type { Flow, FlowNode } from '../lib/flow.ts';
import { money0 } from '../lib/format.ts';
import { iconFor } from '../lib/icons.ts';

interface Placed {
  node: FlowNode;
  parent: string | null;
  /** posición de reposo */
  x: number;
  y: number;
  z: number;
  r: number;
  /** atenuado: no pertenece a la rama abierta */
  dim: boolean;
}

interface Body {
  mesh: Mesh<SphereGeometry, MeshStandardMaterial>;
  halo: Sprite;
  link: Mesh<CylinderGeometry, MeshBasicMaterial> | null;
  pos: Vector3;
  rest: Vector3;
  r: number;
  rTarget: number;
  alpha: number;
  alphaTarget: number;
  phase: number;
  parent: string | null;
  side: FlowNode['side'];
  weight: number;
  leaving: boolean;
}

const UP = new Vector3(0, 1, 0);
const FOV = 38;

/** Reparte los hijos en un anillo: los grandes separados entre sí, para que no se tapen. */
function interleave<T>(sorted: T[]): T[] {
  const out: T[] = new Array(sorted.length);
  let lo = 0;
  let hi = sorted.length - 1;
  sorted.forEach((item, i) => {
    if (i % 2 === 0) out[lo++] = item;
    else out[hi--] = item;
  });
  return out;
}

/** Dónde va cada nodo visible. Es determinista: el mismo mes siempre dibuja el mismo mapa. */
function layout(flow: Flow, path: string[]): Placed[] {
  const out: Placed[] = [];
  const open = new Set(path);
  const last = path[path.length - 1] ?? 'root';
  const deep = path.length >= 3;
  const focusIds = new Set<string>(path);
  for (const c of flow.byId.get(last)?.children ?? []) focusIds.add(c.id);

  const push = (node: FlowNode, parent: string | null, x: number, y: number, z: number, r: number) => {
    out.push({ node, parent, x, y, z, r, dim: deep && !focusIds.has(node.id) });
  };
  push(flow.root, null, 0, 0, 0, 0.6);

  const ring = (parent: FlowNode, px: number, py: number, pz: number, dirY: number, depth: number) => {
    const kids = parent.children;
    if (kids.length === 0) return;
    const max = Math.max(...kids.map((k) => k.amount), 1);
    const order = interleave(kids);
    const n = order.length;
    // tamaño y radio del anillo según el nivel
    const rMin = depth === 2 ? 0.26 : depth === 3 ? 0.2 : 0.15;
    const rMax = depth === 2 ? 0.72 : depth === 3 ? 0.46 : 0.32;
    const gap = depth === 2 ? 0.5 : 0.34;
    const sizes = order.map((k) => rMin + (rMax - rMin) * Math.sqrt(k.amount / max));
    const circumference = sizes.reduce((a, s) => a + s * 2 + gap, 0);
    const R = n === 1 ? 0 : Math.max(depth === 2 ? 1.5 : 0.95, circumference / (2 * Math.PI));
    const drop = depth === 2 ? 1.45 : 1.25;
    let angle = Math.PI / 2 + (depth % 2 ? 0.5 : 0);
    order.forEach((k, i) => {
      const step = n === 1 ? 0 : ((sizes[i] * 2 + gap) / circumference) * Math.PI * 2;
      angle += step / 2;
      const x = px + Math.cos(angle) * R;
      const z = pz + Math.sin(angle) * R;
      // en zigzag: uno más arriba, otro más abajo, para que los vecinos no se tapen al girar
      const y = py + dirY * (drop + (i % 2) * 0.42);
      angle += step / 2;
      push(k, parent.id, x, y, z, sizes[i]);
      if (open.has(k.id) && k.children.length > 0) ring(k, x, y, z, dirY, depth + 1);
    });
  };

  for (const hub of flow.root.children) {
    const dirY = hub.side === 'in' ? 1 : -1;
    const hy = dirY * 1.85;
    push(hub, 'root', 0, hy, 0, 0.4);
    ring(hub, 0, hy, 0, dirY, 2);
  }
  return out;
}

function readTheme() {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string) => css.getPropertyValue(name).trim() || '#888888';
  const series = Array.from({ length: 9 }, (_, i) => get(`--s${i}`));
  const page = get('--page');
  // tema oscuro si el fondo es oscuro: ahí las esferas brillan
  const c = new Color(page);
  return { series, page, ink: get('--ink'), ink2: get('--ink-2'), dark: c.r + c.g + c.b < 1.2 };
}

function glowTexture(): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new CanvasTexture(canvas);
}

export default function MoneyMap({
  flow, path, onSelect, onUnsupported, caption, reserve = 0,
}: {
  flow: Flow;
  /** nodos abiertos, de la raíz al seleccionado */
  path: string[];
  onSelect: (id: string) => void;
  /** se llama si el navegador no puede pintar 3D */
  onUnsupported: () => void;
  /** texto junto al nodo central */
  caption: string;
  /** parte de abajo del lienzo (0-0.5) que tapa la ficha del nodo abierto: el mapa se encuadra por encima */
  reserve?: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const placed = useMemo(() => layout(flow, path), [flow, path]);
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const pathRef = useRef(path);
  pathRef.current = path;
  const flowRef = useRef(flow);
  flowRef.current = flow;
  const reserveRef = useRef(reserve);
  reserveRef.current = reserve;
  const els = useRef(new Map<string, { btn: HTMLButtonElement | null; label: HTMLDivElement | null }>());
  const dragged = useRef(false);
  const api = useRef<{ sync: () => void } | null>(null);
  const [ready, setReady] = useState(false);

  // ------------------------------------------------------------------ escena (se monta una vez)
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      onUnsupported();
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);

    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
    const ambient = new AmbientLight(0xffffff, 1.5);
    const key = new DirectionalLight(0xffffff, 3);
    key.position.set(-3, 5, 6);
    const rim = new DirectionalLight(0xffffff, 0.9);
    rim.position.set(4, -2, -5);
    scene.add(ambient, key, rim);

    const sphere = new SphereGeometry(1, 40, 28);
    const tube = new CylinderGeometry(1, 1, 1, 10, 1, true);
    const glow = glowTexture();
    const bodies = new Map<string, Body>();

    // partículas: el dinero corriendo por los conductos
    const MAX_DOTS = 320;
    const dotPos = new Float32Array(MAX_DOTS * 3);
    const dotGeo = new BufferGeometry();
    dotGeo.setAttribute('position', new BufferAttribute(dotPos, 3));
    const dotMat = new PointsMaterial({ size: 0.11, map: glow, transparent: true, depthWrite: false, sizeAttenuation: true });
    const dots = new Points(dotGeo, dotMat);
    dots.frustumCulled = false;
    scene.add(dots);

    let theme = readTheme();
    const colorOf = (n: FlowNode) =>
      n.kind === 'root' ? theme.ink : n.color >= 0 ? theme.series[n.color] : n.kind === 'hub' ? theme.ink2 : theme.series[0];

    const applyTheme = () => {
      theme = readTheme();
      scene.fog = new Fog(theme.page, 8, 26);
      dotMat.color.set(theme.ink);
      dotMat.blending = theme.dark ? AdditiveBlending : NormalBlending;
      dotMat.opacity = theme.dark ? 0.95 : 0.75;
      ambient.intensity = theme.dark ? 1.15 : 1.9;
      for (const [id, b] of bodies) {
        const p = placedRef.current.find((q) => q.node.id === id);
        if (!p) continue;
        const col = colorOf(p.node);
        b.mesh.material.color.set(col);
        b.mesh.material.emissive.set(col);
        b.mesh.material.emissiveIntensity = theme.dark ? 0.5 : 0.08;
        b.halo.material.color.set(col);
        b.link?.material.color.set(p.node.color >= 0 ? col : theme.ink2);
      }
    };

    const sync = () => {
      const want = new Map(placedRef.current.map((p) => [p.node.id, p]));
      const flowMax = Math.max(flowRef.current.income, flowRef.current.expense, 1);
      for (const [id, p] of want) {
        let b = bodies.get(id);
        if (!b) {
          const col = colorOf(p.node);
          const mesh = new Mesh(sphere, new MeshStandardMaterial({
            color: col, emissive: col, emissiveIntensity: theme.dark ? 0.5 : 0.08,
            roughness: 0.34, metalness: 0.06, transparent: true, opacity: 0,
          }));
          const halo = new Sprite(new SpriteMaterial({
            map: glow, color: col, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending,
          }));
          const link = p.parent
            ? new Mesh(tube, new MeshBasicMaterial({ color: p.node.color >= 0 ? col : theme.ink2, transparent: true, opacity: 0, depthWrite: false }))
            : null;
          // nace en el sitio de su padre y sale hacia el suyo
          const from = p.parent ? bodies.get(p.parent)?.pos : undefined;
          const start = from ? from.clone() : new Vector3(p.x, p.y, p.z);
          b = {
            mesh, halo, link, pos: start, rest: new Vector3(p.x, p.y, p.z), r: reduced ? p.r : 0.01, rTarget: p.r,
            alpha: 0, alphaTarget: 1, phase: (bodies.size * 1.37) % 6.28, parent: p.parent, side: p.node.side,
            weight: p.node.amount / flowMax, leaving: false,
          };
          scene.add(mesh, halo);
          if (link) scene.add(link);
          bodies.set(id, b);
        }
        b.rest.set(p.x, p.y, p.z);
        b.rTarget = p.r;
        b.alphaTarget = p.dim ? 0.1 : 1;
        b.leaving = false;
        b.parent = p.parent;
        b.weight = p.node.amount / flowMax;
      }
      for (const [id, b] of bodies) {
        if (want.has(id)) continue;
        b.leaving = true;
        b.alphaTarget = 0;
        b.rTarget = 0.01;
        const parent = b.parent ? bodies.get(b.parent) : undefined;
        if (parent) b.rest.copy(parent.rest);
      }
    };
    api.current = { sync };
    applyTheme();
    sync();

    // ---------------------------------------------------------------- cámara
    const cam = { yaw: 0.5, pitch: 0.4, dist: 14, target: new Vector3(), user: 0 };
    const goal = { yaw: 0.5, pitch: 0.4, dist: 14, target: new Vector3() };
    let W = 1;
    let H = 1;
    const resize = () => {
      W = Math.max(1, el.clientWidth);
      H = Math.max(1, el.clientHeight);
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    /** Encuadra lo que interesa: todo el mapa, o el nodo abierto con sus hijos y de dónde cuelga. */
    const frame = () => {
      const all = placedRef.current;
      const path = pathRef.current;
      const sel = path[path.length - 1];
      const node = all.find((p) => p.node.id === sel);
      const zoomed = path.length >= 2 && Boolean(node);
      const pick = zoomed
        ? all.filter((p) => p.node.id === sel || p.parent === sel || p.node.id === node!.parent)
        : all;
      // el eje de giro pasa por el centro de lo que se mira
      let cx = 0, cz = 0, minY = Infinity, maxY = -Infinity;
      for (const p of pick) { cx += p.x; cz += p.z; minY = Math.min(minY, p.y - p.r); maxY = Math.max(maxY, p.y + p.r); }
      cx /= pick.length || 1;
      cz /= pick.length || 1;
      let halfW = 0.6;
      for (const p of pick) halfW = Math.max(halfW, Math.hypot(p.x - cx, p.z - cz) + p.r);
      // sitio para los nombres bajo los nodos
      const below = 0.8;
      const keep = zoomed ? Math.max(0, Math.min(0.5, reserveRef.current)) : 0;
      const halfH = ((maxY - minY) / 2 + 0.3 + below / 2) / (1 - keep);
      const vfov = (FOV * Math.PI) / 180;
      const tanV = Math.tan(vfov / 2);
      const tanH = tanV * (W / H);
      goal.dist = Math.max(halfH / tanV, (halfW + 0.35) / tanH) + halfW * 0.55;
      // con la ficha abierta, el centro de lo que se mira sube: la cámara apunta más abajo
      goal.target.set(cx, (minY + maxY) / 2 - below / 2 + 0.3 - keep * goal.dist * tanV, cz);
      // al abrir un nodo del anillo, el mapa gira para ponerlo de frente
      if (node && path.length >= 3 && Math.hypot(node.x, node.z) > 0.2) goal.yaw = nearestTurn(Math.atan2(node.x, node.z), cam.yaw);
      if (!dragging) goal.pitch += ((zoomed ? 0.34 : 0.4) - goal.pitch) * 0.04;
    };
    const nearestTurn = (a: number, from: number) => a + Math.round((from - a) / (Math.PI * 2)) * Math.PI * 2;

    // ---------------------------------------------------------------- arrastrar para girar
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let moved = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      moved = 0;
      dragged.current = false;
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 6) return;
      dragged.current = true;
      goal.yaw -= dx * 0.008;
      goal.pitch = Math.max(-0.2, Math.min(0.95, goal.pitch + dy * 0.004));
      cam.user = performance.now();
    };
    const up = () => { dragging = false; };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    // ---------------------------------------------------------------- bucle
    const v = new Vector3();
    const dir = new Vector3();
    const q = new Quaternion();
    let raf = 0;
    let before = performance.now();
    let tick = 0;
    let running = true;
    const boxes: { id: string; x0: number; y0: number; x1: number; y1: number }[] = [];
    const labelSize = new Map<string, { w: number; h: number }>();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!running) return;
      const dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      tick++;
      const ease = reduced ? 1 : 1 - Math.exp(-dt * 6.5);
      frame();
      // giro lento mientras nadie toca y no hay nada abierto
      const idle = now - cam.user > 3500 && !dragging;
      if (!reduced && idle && pathRef.current.length < 3) goal.yaw += dt * 0.1;
      cam.yaw += (goal.yaw - cam.yaw) * ease;
      cam.pitch += (goal.pitch - cam.pitch) * ease;
      cam.dist += (goal.dist - cam.dist) * ease;
      cam.target.lerp(goal.target, ease);
      camera.position.set(
        cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
        cam.target.y + Math.sin(cam.pitch) * cam.dist,
        cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
      );
      camera.lookAt(cam.target);
      camera.updateMatrixWorld();
      if (scene.fog instanceof Fog) {
        scene.fog.near = cam.dist * 0.95;
        scene.fog.far = cam.dist * 2.7;
      }

      const t = now / 1000;
      for (const [id, b] of bodies) {
        const float = reduced ? 0 : 0.07;
        v.copy(b.rest);
        v.x += Math.cos(t * 0.55 + b.phase) * float;
        v.y += Math.sin(t * 0.7 + b.phase * 1.3) * float;
        v.z += Math.sin(t * 0.45 + b.phase * 0.7) * float;
        b.pos.lerp(v, ease);
        b.r += (b.rTarget - b.r) * ease;
        b.alpha += (b.alphaTarget - b.alpha) * ease;
        b.mesh.position.copy(b.pos);
        b.mesh.scale.setScalar(b.r);
        b.mesh.material.opacity = b.alpha;
        const solid = b.alpha > 0.985;
        if (b.mesh.material.transparent === solid) {
          b.mesh.material.transparent = !solid;
          b.mesh.material.needsUpdate = true;
        }
        b.halo.position.copy(b.pos);
        b.halo.scale.setScalar(b.r * 4.2);
        b.halo.material.opacity = theme.dark ? 0.26 * b.alpha : 0;
        if (b.leaving && b.alpha < 0.02) {
          scene.remove(b.mesh, b.halo);
          b.mesh.material.dispose();
          b.halo.material.dispose();
          if (b.link) { scene.remove(b.link); b.link.material.dispose(); }
          bodies.delete(id);
        }
      }
      // conductos
      let d = 0;
      for (const b of bodies.values()) {
        const parent = b.parent ? bodies.get(b.parent) : undefined;
        if (!b.link || !parent) { if (b.link) b.link.visible = false; continue; }
        dir.subVectors(b.pos, parent.pos);
        const len = dir.length();
        if (len < 0.001) { b.link.visible = false; continue; }
        b.link.visible = true;
        b.link.position.copy(parent.pos).addScaledVector(dir, 0.5);
        b.link.quaternion.copy(q.setFromUnitVectors(UP, dir.clone().normalize()));
        const thick = 0.014 + 0.085 * Math.sqrt(Math.max(0, b.weight));
        b.link.scale.set(thick, len, thick);
        b.link.material.opacity = Math.min(b.alpha, parent.alpha) * (theme.dark ? 0.42 : 0.5);
        // el dinero baja: de las fuentes al centro y del centro a los gastos
        if (!reduced && b.alpha > 0.5 && !b.leaving) {
          const count = Math.max(1, Math.min(7, Math.round(1 + b.weight * 7)));
          const speed = 0.22 + 0.12 * (1 - b.weight);
          for (let i = 0; i < count && d < MAX_DOTS; i++) {
            let k = (t * speed + i / count + b.phase) % 1;
            if (b.side === 'in') k = 1 - k;
            dotPos[d * 3] = parent.pos.x + dir.x * k;
            dotPos[d * 3 + 1] = parent.pos.y + dir.y * k;
            dotPos[d * 3 + 2] = parent.pos.z + dir.z * k;
            d++;
          }
        }
      }
      dotGeo.setDrawRange(0, d);
      dotGeo.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);

      // ---- HTML encima: botones, iconos y nombres
      const scale = H / 2 / Math.tan((FOV * Math.PI) / 360);
      const order = placedRef.current;
      boxes.length = 0;
      // medir los nombres obliga al navegador a recalcular: se hace de tarde en tarde y todos de una vez
      if (tick % 40 === 1 || labelSize.size < order.length) {
        for (const p of order) {
          const label = els.current.get(p.node.id)?.label;
          if (label) labelSize.set(p.node.id, { w: label.offsetWidth, h: label.offsetHeight });
        }
      }
      const labels: { id: string; el: HTMLDivElement; x: number; y: number; pr: number; w: number; h: number; force: boolean; side: boolean }[] = [];
      const selected = pathRef.current[pathRef.current.length - 1];
      for (const p of order) {
        const b = bodies.get(p.node.id);
        const ui = els.current.get(p.node.id);
        if (!b || !ui?.btn) continue;
        v.copy(b.pos).applyMatrix4(camera.matrixWorldInverse);
        const depth = -v.z;
        if (depth < 0.2) { ui.btn.style.opacity = '0'; if (ui.label) ui.label.style.opacity = '0'; continue; }
        const px = W / 2 + (v.x * scale) / depth;
        const py = H / 2 - (v.y * scale) / depth;
        const pr = Math.max(4, (b.r * scale) / depth);
        const far = Math.max(0, Math.min(1, (depth - cam.dist * 0.8) / (cam.dist * 0.9)));
        const size = pr * 2;
        ui.btn.style.transform = `translate3d(${(px - pr).toFixed(1)}px,${(py - pr).toFixed(1)}px,0)`;
        ui.btn.style.width = ui.btn.style.height = `${size.toFixed(1)}px`;
        ui.btn.style.opacity = String(Math.max(0, b.alpha * (1 - far * 0.55)));
        ui.btn.style.zIndex = String(1000 - Math.round(depth * 20));
        ui.btn.style.pointerEvents = b.alpha < 0.1 ? 'none' : 'auto';
        ui.btn.style.setProperty('--icon', `${Math.max(0, Math.min(26, pr * 0.9)).toFixed(1)}px`);
        if (b.alpha > 0.5) boxes.push({ id: p.node.id, x0: px - pr * 0.8, y0: py - pr * 0.8, x1: px + pr * 0.8, y1: py + pr * 0.8 });
        if (ui.label) {
          const { w, h } = labelSize.get(p.node.id) ?? { w: 60, h: 28 };
          const side = p.node.level <= 1;
          const force = p.node.id === selected || side;
          const visible = !p.dim && b.alpha > 0.5 && (force || far < 0.5);
          if (visible) labels.push({ id: p.node.id, el: ui.label, x: px, y: py, pr, w, h, force, side });
          else ui.label.style.opacity = '0';
          ui.label.style.zIndex = String(2000 - Math.round(depth * 20));
        }
      }
      // los nombres no se pisan: primero el seleccionado y los nodos grandes
      if (tick % 2 === 0) {
        labels.sort((a, b2) => Number(b2.force) - Number(a.force) || b2.pr - a.pr);
        const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
        for (const l of labels) {
          // junto al nodo (eje central) o debajo de él (anillos)
          const left = l.side ? l.x + l.pr + 8 : Math.max(2, Math.min(W - l.w - 2, l.x - l.w / 2));
          const top = l.side ? l.y - l.h / 2 : l.y + l.pr + 4;
          const box = { x0: left, y0: top, x1: left + l.w, y1: top + l.h };
          const out = box.x1 > W - 2 || box.y1 > H - 2 || box.y0 < 2;
          const over = (o: { x0: number; y0: number; x1: number; y1: number }, pad: number) =>
            box.x0 < o.x1 + pad && box.x1 > o.x0 - pad && box.y0 < o.y1 + pad / 2 && box.y1 > o.y0 - pad / 2;
          // ni encima de otro nombre ni encima de otra esfera
          const hit = taken.some((o) => over(o, 4)) || boxes.some((o) => o.id !== l.id && over(o, 0));
          if ((hit || out) && !l.force) { l.el.style.opacity = '0'; continue; }
          taken.push(box);
          l.el.style.opacity = '1';
          l.el.style.transform = `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0)`;
          l.el.style.alignItems = l.side ? 'flex-start' : 'center';
        }
      }
    };
    raf = requestAnimationFrame(draw);
    setReady(true);

    const visibility = () => { running = !document.hidden; before = performance.now(); };
    document.addEventListener('visibilitychange', visibility);
    const io = new IntersectionObserver(([entry]) => { running = entry.isIntersecting && !document.hidden; before = performance.now(); });
    io.observe(el);
    const mo = new MutationObserver(applyTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);

    return () => {
      cancelAnimationFrame(raf);
      api.current = null;
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      mq.removeEventListener('change', applyTheme);
      document.removeEventListener('visibilitychange', visibility);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      for (const b of bodies.values()) {
        b.mesh.material.dispose();
        b.halo.material.dispose();
        b.link?.material.dispose();
      }
      sphere.dispose();
      tube.dispose();
      glow.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      renderer.dispose();
      canvas.remove();
    };
    // la escena vive lo que vive el componente; los datos entran por `sync`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api.current?.sync();
  }, [placed]);

  const selected = path[path.length - 1];
  return (
    <div
      ref={host}
      className="mm relative h-full w-full touch-pan-y overflow-hidden select-none"
      onClick={(e) => {
        // tocar el fondo sube un nivel
        if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === 'CANVAS') {
          if (!dragged.current && path.length > 1) onSelect(path[path.length - 2]);
        }
      }}
    >
      {placed.map((p) => {
        const Icon = iconFor(p.node.icon);
        const isRoot = p.node.kind === 'root';
        const onInk = p.node.color < 0;
        return (
          <div key={p.node.id} className={ready ? '' : 'invisible'}>
            <button
              ref={(b) => {
                const e = els.current.get(p.node.id) ?? { btn: null, label: null };
                e.btn = b;
                els.current.set(p.node.id, e);
              }}
              type="button"
              aria-label={`${p.node.name}: ${money0(p.node.amount)}${p.node.children.length ? '. Abrir' : ''}`}
              aria-pressed={selected === p.node.id}
              onClick={() => { if (!dragged.current) onSelect(p.node.id); }}
              className="mm-node absolute top-0 left-0 grid place-items-center rounded-full outline-none"
              style={{ color: isRoot ? 'var(--on-inverse)' : onInk ? 'var(--surface)' : `var(--on-s${p.node.color})`, opacity: 0 }}
            >
              <Icon aria-hidden="true" style={{ width: 'var(--icon)', height: 'var(--icon)' }} strokeWidth={2.1} />
            </button>
            <div
              ref={(l) => {
                const e = els.current.get(p.node.id) ?? { btn: null, label: null };
                e.label = l;
                els.current.set(p.node.id, e);
              }}
              aria-hidden="true"
              className="mm-label pointer-events-none absolute top-0 left-0 flex flex-col items-center text-center whitespace-nowrap"
              style={{ opacity: 0 }}
            >
              <span className="text-[12px] leading-tight font-semibold text-ink">{isRoot ? caption : p.node.name}</span>
              {!isRoot && <span className="tnum text-[11.5px] leading-tight text-ink-2">{money0(p.node.amount)}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
