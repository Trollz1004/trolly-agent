import type { GarmentCategory } from './studio-types.ts';

export interface WardrobePick {
  id: string;
  name: string;
  category: GarmentCategory;
  color: string;
  shopUrl: string;
  shopLabel: string;
}

/** Public marketplace search. No affiliate code is attached. */
export const WARDROBE_SHOP_URL = 'https://booth.pm/en/search/3D%20clothing';

const shop = { shopUrl: WARDROBE_SHOP_URL, shopLabel: 'Browse similar on BOOTH' };

/** Original closet. Not store art, and not another platform's skins. */
export const WARDROBE_CATALOG: WardrobePick[] = [
  { id: 'garment-turtleneck', name: 'Cyan turtleneck', category: 'top', color: '#22c1e8', ...shop },
  { id: 'garment-crew', name: 'Black crew tee', category: 'top', color: '#161616', ...shop },
  { id: 'garment-oxford', name: 'White oxford', category: 'top', color: '#f4f4f4', ...shop },
  { id: 'garment-hoodie', name: 'Navy hoodie', category: 'top', color: '#1e3a5f', ...shop },
  { id: 'garment-denim', name: 'Indigo jacket', category: 'top', color: '#355c8a', ...shop },
  { id: 'garment-dress', name: 'Slate day dress', category: 'dress', color: '#334155', ...shop },
  { id: 'garment-hat', name: 'Midnight cap', category: 'hat', color: '#24101f', ...shop },
  { id: 'garment-sneakers', name: 'White court sneakers', category: 'shoes', color: '#f8fafc', ...shop },
  { id: 'garment-shoes', name: 'Black ankle boots', category: 'shoes', color: '#24101f', ...shop },
];
