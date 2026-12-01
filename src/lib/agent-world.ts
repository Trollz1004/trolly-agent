import * as THREE from 'three';

import type { AgentProfile } from './agency-roster';

/**
 * The agent world: every local agency skill stands on the floor as a character.
 *
 * Panda does not hand back a card in a table; it names one skill, and that
 * character steps forward out of the squad. Clicking a character picks that
 * skill for the next Director plan. No assets, no network, no panel.
 */

export interface AgentStation {
  id: string;
  name: string;
  x: number;
  z: number;
  facing: number;
  scale: number;
  /** 0 is the working row nearest the camera; deeper tiers stand behind. */
  tier: number;
  colour: number;
}

const DIVISION_ACCENTS: Record<string, number> = {
  academic: 0x60a5fa,
  design: 0xffd21a,
  engineering: 0x5eead4,
  finance: 0xa3e635,
  'game-development': 0xf472b6,
  gis: 0x34d399,
  marketing: 0xfb923c,
  'paid-media': 0xf87171,
  product: 0xffd21a,
  'project-management': 0xc084fc,
  research: 0x93c5fd,
  sales: 0xfbbf24,
  security: 0xef4444,
  'spatial-computing': 0x22d3ee,
  specialized: 0x94a3b8,
  support: 0x4ade80,
  testing: 0xe879f9,
};

const FALLBACK_ACCENTS = [0xffd21a, 0xef4444, 0x5eead4, 0x93c5fd, 0xc084fc, 0x4ade80];

/** Stable colour per skill id, so a character never changes team between runs. */
export function accentFor(id: string): number {
  const named = DIVISION_ACCENTS[id];
  if (named) return named;
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return FALLBACK_ACCENTS[hash % FALLBACK_ACCENTS.length];
}

const ROW_CAPACITY = [5, 6, 6];
const ROW_SPACING = 0.70;
const ROW_DEPTH = 0.95;
const MAX_AGENTS = 17;
export const FORMATION_WIDTH = 4.3;

/**
 * A party block, not a list: the working row nearest the camera, deeper tiers
 * behind it, everyone facing out. Positions are pure numbers so the formation
 * can be tested without a renderer.
 */
export function agentWorldLayout(agents: Pick<AgentProfile, 'id' | 'name'>[]): AgentStation[] {
  const list = agents.slice(0, MAX_AGENTS);
  if (!list.length) return [];

  const stations: AgentStation[] = [];
  let cursor = 0;
  ROW_CAPACITY.forEach((capacity, tier) => {
    const row = list.slice(cursor, cursor + capacity);
    cursor += row.length;
    const spacing = ROW_SPACING * (1 + tier * 0.1);
    row.forEach((agent, index) => {
      const x = (index - (row.length - 1) / 2) * spacing;
      const z = 2.1 + tier * ROW_DEPTH;
      stations.push({
        id: agent.id,
        name: agent.name,
        x,
        z,
        facing: Math.atan2(x, z) * 0.35,
        scale: 1 - tier * 0.07,
        tier,
        colour: accentFor(agent.id),
      });
    });
  });
  return stations;
}

interface Pawn {
  station: AgentStation;
  root: THREE.Group;
  torso: THREE.Mesh;
  ring: THREE.Mesh;
  ringMaterial: THREE.MeshBasicMaterial;
  beamMaterial: THREE.MeshBasicMaterial;
  beam: THREE.Mesh;
  label: THREE.Sprite | null;
  index: number;
  emphasis: number;
}

const BODY = 0x1c2128;
const HEAD = 0x2a3038;

export class AgentWorld {
  readonly group = new THREE.Group();

  private readonly pawns = new Map<string, Pawn>();
  private readonly disposables: { dispose: () => void }[] = [];
  private active: string | null = null;

  constructor(agents: Pick<AgentProfile, 'id' | 'name'>[]) {
    this.group.name = 'agent-world';
    agentWorldLayout(agents).forEach((station, index) => {
      const pawn = this.buildPawn(station, index);
      this.pawns.set(station.id, pawn);
      this.group.add(pawn.root);
    });
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildPawn(station: AgentStation, index: number): Pawn {
    const accent = station.colour;
    const root = new THREE.Group();
    root.position.set(station.x, 0, station.z);
    root.rotation.y = station.facing;
    root.scale.setScalar(station.scale);
    root.userData.agentId = station.id;

    const bodyMaterial = this.track(new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.7, metalness: 0.08 }));
    const headMaterial = this.track(new THREE.MeshStandardMaterial({ color: HEAD, roughness: 0.6, metalness: 0.12 }));
    const accentMaterial = this.track(new THREE.MeshStandardMaterial({
      color: accent,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 0.55,
      roughness: 0.45,
      metalness: 0.1,
    }));

    const torsoGeometry = this.track(new THREE.CapsuleGeometry(0.15, 0.42, 6, 18));
    const torso = new THREE.Mesh(torsoGeometry, bodyMaterial);
    torso.position.y = 0.38;
    torso.castShadow = true;
    torso.userData.agentId = station.id;
    root.add(torso);

    const headGeometry = this.track(new THREE.SphereGeometry(0.135, 20, 16));
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.y = 0.83;
    head.userData.agentId = station.id;
    root.add(head);

    const visorGeometry = this.track(new THREE.BoxGeometry(0.17, 0.05, 0.03));
    const visor = new THREE.Mesh(visorGeometry, accentMaterial);
    visor.position.set(0, 0.85, 0.122);
    visor.userData.agentId = station.id;
    root.add(visor);

    const plateGeometry = this.track(new THREE.BoxGeometry(0.24, 0.05, 0.03));
    const plate = new THREE.Mesh(plateGeometry, accentMaterial);
    plate.position.set(0, 0.52, 0.132);
    plate.userData.agentId = station.id;
    root.add(plate);

    const padGeometry = this.track(new THREE.SphereGeometry(0.055, 14, 10));
    for (const side of [-1, 1] as const) {
      const pad = new THREE.Mesh(padGeometry, accentMaterial);
      pad.position.set(0.165 * side, 0.6, 0);
      pad.userData.agentId = station.id;
      root.add(pad);
    }

    const ringGeometry = this.track(new THREE.RingGeometry(0.29, 0.33, 40));
    const ringMaterial = this.track(new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.006;
    root.add(ring);

    const beamGeometry = this.track(new THREE.CylinderGeometry(0.32, 0.32, 1.5, 24, 1, true));
    const beamMaterial = this.track(new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const beam = new THREE.Mesh(beamGeometry, beamMaterial);
    beam.position.y = 0.75;
    beam.visible = false;
    root.add(beam);

    const label = this.buildLabel(station.name);
    if (label) {
      label.position.y = 1.06 + station.tier * 0.05;
      root.add(label);
    }

    return {
      station,
      root,
      torso,
      ring,
      ringMaterial,
      beamMaterial,
      beam,
      label,
      index,
      emphasis: 0,
    };
  }

  private buildLabel(name: string): THREE.Sprite | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 80;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.font = '600 26px "Segoe UI", system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = 'rgba(6, 8, 10, 0.72)';
    context.fillRect(0, 14, canvas.width, 52);
    context.fillStyle = '#f4f1ea';
    context.fillText(name.toUpperCase().slice(0, 20), canvas.width / 2, 41);
    const texture = this.track(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = this.track(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }));
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.58, 0.12, 1);
    return sprite;
  }

  setRouted(agentId: string | null) {
    this.active = agentId && this.pawns.has(agentId) ? agentId : null;
  }

  get routed(): string | null {
    return this.active;
  }

  update(elapsed: number, delta: number, reducedMotion: boolean) {
    for (const pawn of this.pawns.values()) {
      const target = pawn.station.id === this.active ? 1 : 0;
      pawn.emphasis = THREE.MathUtils.damp(pawn.emphasis, target, 9, delta);
      const phase = pawn.index * 0.7;
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 1.5 + phase) * 0.012;
      const step = pawn.emphasis * 0.45;

      pawn.root.position.set(
        pawn.station.x * (1 - pawn.emphasis * 0.06),
        bob,
        pawn.station.z - step,
      );
      pawn.root.rotation.y = pawn.station.facing + (reducedMotion ? 0 : Math.sin(elapsed * 0.5 + phase) * 0.02);
      pawn.torso.scale.y = 1 + (reducedMotion ? 0 : Math.sin(elapsed * 1.9 + phase) * 0.012);

      pawn.ring.scale.setScalar(1 + pawn.emphasis * 0.28);
      pawn.ringMaterial.opacity = 0.32 + pawn.emphasis * 0.5;
      pawn.beam.visible = pawn.emphasis > 0.02;
      pawn.beamMaterial.opacity = 0.04 + pawn.emphasis * 0.13;
      if (pawn.label) pawn.label.material.opacity = 0.5 + pawn.emphasis * 0.5;
    }
  }

  /** Which character is under the cursor, if any. */
  pick(raycaster: THREE.Raycaster): string | null {
    const roots = [...this.pawns.values()].map((pawn) => pawn.root);
    for (const hit of raycaster.intersectObjects(roots, true)) {
      const id = hit.object.userData.agentId;
      if (typeof id === 'string') return id;
    }
    return null;
  }

  dispose() {
    this.disposables.forEach((item) => item.dispose());
    this.disposables.length = 0;
    this.pawns.clear();
    this.group.clear();
  }
}
