import * as THREE from 'three';
import type { VRM } from '@pixiv/three-vrm';

import type { GarmentCategory, StudioGarment } from './studio-types.ts';

export interface GarmentPieceSpec {
  shape: 'sphere' | 'cylinder' | 'dress';
  bone: 'head' | 'chest' | 'hips' | 'leftFoot' | 'rightFoot';
  position: [number, number, number];
  scale: [number, number, number];
}

export function buildGarmentSpec(category: GarmentCategory, height: number): { shape: GarmentCategory; pieces: GarmentPieceSpec[] } {
  const h = Math.max(0.5, Math.min(3, height));
  if (category === 'hat') return { shape: category, pieces: [
    { shape: 'cylinder', bone: 'head', position: [0, h * 0.07, 0], scale: [h * 0.10, h * 0.038, h * 0.10] },
    { shape: 'cylinder', bone: 'head', position: [0, h * 0.05, 0], scale: [h * 0.13, h * 0.012, h * 0.13] },
  ] };
  if (category === 'top') return { shape: category, pieces: [
    { shape: 'cylinder', bone: 'chest', position: [0, -h * 0.09, h * 0.02], scale: [h * 0.25, h * 0.34, h * 0.2] },
  ] };
  if (category === 'dress') return { shape: category, pieces: [
    { shape: 'dress', bone: 'chest', position: [0, -h * 0.20, h * 0.02], scale: [h * 0.34, h * 0.56, h * 0.28] },
  ] };
  return { shape: category, pieces: [
    { shape: 'sphere', bone: 'leftFoot', position: [0, -h * 0.015, h * 0.07], scale: [h * 0.07, h * 0.025, h * 0.11] },
    { shape: 'sphere', bone: 'rightFoot', position: [0, -h * 0.015, h * 0.07], scale: [h * 0.07, h * 0.025, h * 0.11] },
  ] };
}

/** A deliberately modest, reusable outfit for any humanoid VRM. */
export function safeGarmentSpecs(height: number) {
  return [buildGarmentSpec('dress', height), buildGarmentSpec('shoes', height)];
}

export function normalizeHexColor(value: string): string {
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return `#${value.slice(1).split('').map((part) => part + part).join('')}`.toLowerCase();
  }
  return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : '#fb7185';
}

export type BaseCoverage = 'full' | 'partial' | 'none';

/**
 * How much of the avatar its own clothing covers, read from VRoid material
 * names. Only recognised names count, so an unknown model is 'none'.
 */
export function baseCoverage(materialNames: string[]): BaseCoverage {
  const has = (part: RegExp) => materialNames.some((name) => part.test(name));
  if (has(/Onepiece.*CLOTH/i) || (has(/Tops.*CLOTH/i) && has(/Bottoms.*CLOTH/i))) return 'full';
  return has(/(?:Tops|Bottoms).*CLOTH/i) ? 'partial' : 'none';
}

export function shouldHideBaseShoes(materialName: string): boolean {
  return /Shoes.*CLOTH/i.test(materialName);
}

export function normalizeHairSettings(input: { color: string; length: number; volume: number }) {
  return {
    color: normalizeHexColor(input.color),
    length: Math.max(0.7, Math.min(1.6, Number(input.length) || 1)),
    volume: Math.max(0.7, Math.min(1.5, Number(input.volume) || 1)),
  };
}

/** Bone-fitted, recolorable parametric garments and hair controls. */
export class AvatarWardrobe {
  private model: THREE.Object3D | null = null;
  private vrm: VRM | null = null;
  private height = 1.6;
  private garments = new Map<string, THREE.Object3D[]>();
  private safePieces: THREE.Object3D[] = [];
  private coverage: BaseCoverage = 'none';
  private garmentCategories = new Map<string, GarmentCategory>();
  private clothingMaterials = new Map<THREE.Material, boolean>();
  private textures = new Map<string, THREE.Texture>();
  private hairMaterials = new Map<THREE.Material, THREE.Color>();
  private hairMeshes = new Map<THREE.Object3D, THREE.Vector3>();

  attach(model: THREE.Object3D, vrm: VRM | null, height: number) {
    this.clearGarments();
    this.clearSafeGarments();
    this.model = model;
    this.vrm = vrm;
    this.height = Math.max(0.5, height);
    this.hairMaterials.clear();
    this.hairMeshes.clear();
    this.clothingMaterials.clear();
    this.garmentCategories.clear();
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (/(?:Tops|Bottoms|Onepiece|Shoes).*CLOTH/i.test(material.name) && !this.clothingMaterials.has(material)) {
          this.clothingMaterials.set(material, material.visible);
        }
      }
      const hair = /hair|kami|髪/i.test(`${object.name} ${materials.map((m) => m.name).join(' ')}`);
      if (!hair) return;
      this.hairMeshes.set(object, object.scale.clone());
      for (const material of materials) {
        if ('color' in material && material.color instanceof THREE.Color && !this.hairMaterials.has(material)) {
          this.hairMaterials.set(material, material.color.clone());
        }
      }
    });
    // Fail closed: a model without recognisable clothing keeps the stage covered.
    this.coverage = baseCoverage(
      [...this.clothingMaterials].filter(([, visible]) => visible).map(([material]) => material.name),
    );
    this.updateOutfit();
  }

  applyGarment(garment: Pick<StudioGarment, 'id' | 'category' | 'color' | 'scale' | 'imageUrl'>) {
    if (!this.model) throw new Error('Load an avatar before adding clothes.');
    this.removeGarment(garment.id);
    this.garmentCategories.set(garment.id, garment.category);
    const spec = buildGarmentSpec(garment.category, this.height);
    const texture = garment.imageUrl ? this.texture(garment.imageUrl) : null;
    if (texture) texture.repeat.setScalar(Math.max(0.25, Math.min(4, garment.scale || 1)));
    const material = new THREE.MeshStandardMaterial({
      color: normalizeHexColor(garment.color),
      map: texture,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.04,
    });
    this.garments.set(garment.id, this.createPieces(spec, material));
    this.updateOutfit();
  }

  private createPieces(
    spec: ReturnType<typeof buildGarmentSpec>,
    material: THREE.Material,
  ): THREE.Object3D[] {
    if (!this.model?.parent) throw new Error('The avatar scene is not ready.');
    const pieces: THREE.Object3D[] = [];
    for (const piece of spec.pieces) {
      const geometry = piece.shape === 'sphere'
        ? new THREE.SphereGeometry(0.5, 32, 20)
        : piece.shape === 'dress'
          ? new THREE.CylinderGeometry(0.38, 0.62, 1, 48, 1, false)
          : new THREE.CylinderGeometry(0.5, 0.5, 1, 48, 1, false);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.wardrobe = true;
      const bone = this.vrm?.humanoid.getNormalizedBoneNode(piece.bone) ?? this.model;
      this.model.parent.updateWorldMatrix(true, true);
      const worldPosition = bone.getWorldPosition(new THREE.Vector3());
      worldPosition.add(new THREE.Vector3(...piece.position));
      this.model.parent.add(mesh);
      mesh.position.copy(this.model.parent.worldToLocal(worldPosition.clone()));
      mesh.scale.set(...piece.scale);
      bone.attach(mesh);
      pieces.push(mesh);
    }
    return pieces;
  }

  /**
   * The model's own clothes always stay on and chosen pieces go over them. Only
   * its shoes are swapped. A partly dressed model also gets a day dress and
   * shoes unless the user already picked them.
   */
  private updateOutfit() {
    const worn = [...this.garmentCategories.values()];
    for (const [material, original] of this.clothingMaterials) {
      material.visible = worn.includes('shoes') && shouldHideBaseShoes(material.name) ? false : original;
    }
    this.clearSafeGarments();
    if (!this.model || this.coverage !== 'partial') return;
    const colors = { dress: '#334155', shoes: '#111827' } as Record<string, string>;
    for (const spec of safeGarmentSpecs(this.height)) {
      if (worn.includes(spec.shape)) continue;
      const material = new THREE.MeshStandardMaterial({
        color: colors[spec.shape], side: THREE.DoubleSide, roughness: 0.78, metalness: 0.02,
      });
      this.safePieces.push(...this.createPieces(spec, material));
    }
  }

  /** True when the avatar is recognisably dressed and may be shown. */
  get safeReady(): boolean {
    return !!this.model && this.coverage !== 'none';
  }

  private clearSafeGarments() {
    for (const piece of this.safePieces) {
      piece.parent?.remove(piece);
      if (piece instanceof THREE.Mesh) {
        piece.geometry.dispose();
        const materials = Array.isArray(piece.material) ? piece.material : [piece.material];
        materials.forEach((material) => material.dispose());
      }
    }
    this.safePieces = [];
  }

  private texture(url: string): THREE.Texture {
    const existing = this.textures.get(url);
    if (existing) return existing;
    const texture = new THREE.TextureLoader().load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    this.textures.set(url, texture);
    return texture;
  }

  setHair(settings: { color: string; length: number; volume: number }) {
    const hair = normalizeHairSettings(settings);
    for (const [material] of this.hairMaterials) {
      if ('color' in material && material.color instanceof THREE.Color) material.color.set(hair.color);
      if ('map' in material) {
        (material as THREE.MeshStandardMaterial).map = null;
        material.needsUpdate = true;
      }
    }
    for (const [mesh, original] of this.hairMeshes) {
      mesh.scale.set(original.x * hair.volume, original.y * hair.length, original.z * hair.volume);
    }
  }

  removeGarment(id: string) {
    const pieces = this.garments.get(id) ?? [];
    for (const piece of pieces) {
      piece.parent?.remove(piece);
      if (piece instanceof THREE.Mesh) {
        piece.geometry.dispose();
        const materials = Array.isArray(piece.material) ? piece.material : [piece.material];
        materials.forEach((material) => material.dispose());
      }
    }
    this.garments.delete(id);
    this.garmentCategories.delete(id);
    this.updateOutfit();
  }

  clearGarments() {
    for (const id of [...this.garments.keys()]) this.removeGarment(id);
  }

  dispose() {
    this.clearGarments();
    this.clearSafeGarments();
    for (const texture of this.textures.values()) texture.dispose();
    this.textures.clear();
    this.hairMaterials.clear();
    this.hairMeshes.clear();
    this.clothingMaterials.clear();
    this.garmentCategories.clear();
  }
}
