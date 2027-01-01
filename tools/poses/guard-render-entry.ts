// Browser side of guard-render.mjs: poses the real GLBs with the game's poser and draws one labelled cell each.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { Poser } from '../../src/scenes/three/poser';
import { frames } from './guardFrames';

interface Cell {
  model: string;
  url: string;
  frame: string;
  label: string;
  note: string;
}
const W = 280;
const H = 380;

async function sheet(cells: Cell[], columns: number): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.id = 'sheet';
  canvas.width = W * columns;
  canvas.height = H * Math.ceil(cells.length / columns);
  document.body.append(canvas);
  const out = canvas.getContext('2d')!;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  const draco = new DRACOLoader().setDecoderPath('/assets/3d/draco/').setDecoderConfig({ type: 'js' });
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const models = new Map<string, Promise<THREE.Group>>();
  const list = frames();
  for (const [index, cell] of cells.entries()) {
    models.set(cell.model, models.get(cell.model) ?? loader.loadAsync(cell.url).then((g) => g.scene));
    const scene = await models.get(cell.model)!;
    const world = new THREE.Scene();
    world.background = new THREE.Color('#2a2f3f');
    const sun = new THREE.DirectionalLight('#ffffff', 2.2);
    sun.position.set(2, 4, 3);
    world.add(new THREE.AmbientLight('#ffffff', 1.6), sun);
    const holder = new THREE.Group();
    world.add(holder);
    const poser = new Poser(THREE, scene, holder);
    poser.apply(list.find((f) => f.name === cell.frame)!.pose);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    const middle = box.getCenter(new THREE.Vector3());
    const reach = Math.max(box.max.y - box.min.y, box.max.x - box.min.x, box.max.z - box.min.z);
    const camera = new THREE.PerspectiveCamera(28, W / H, 0.1, 50);
    camera.position.set(middle.x + reach * 0.55, middle.y + reach * 0.12, middle.z + reach * 1.9);
    camera.lookAt(middle);
    renderer.render(world, camera);
    const x = (index % columns) * W;
    const y = Math.floor(index / columns) * H;
    out.drawImage(renderer.domElement, x, y, W, H);
    out.fillStyle = '#ffffffee';
    out.font = '13px sans-serif';
    out.fillText(cell.label, x + 6, y + 16);
    out.fillStyle = cell.note.startsWith('pass') ? '#7ee787' : cell.note.startsWith('fail') ? '#ff7b72' : '#d2a8ff';
    out.fillText(cell.note, x + 6, y + H - 8);
    poser.apply(list[0].pose);
    holder.remove(scene);
  }
}
(window as unknown as { sheet: typeof sheet }).sheet = sheet;
