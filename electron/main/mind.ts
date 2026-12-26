import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * The agent's "mind": a persona (its consciousness), long-term memories it
 * keeps about the user, and reusable prompt recipes.
 *
 * Everything is a small JSON document in the app's local data directory — no database,
 * no cloud, readable by hand.
 */
export interface Persona {
  id: string;
  name: string;
  content: string;
  updatedAt: string;
}

export interface Memory {
  id: string;
  title: string;
  content: string;
  tags: string[];
  updatedAt: string;
}

export interface Recipe {
  id: string;
  title: string;
  prompt: string;
  updatedAt: string;
}

export interface Mind {
  personas: Persona[];
  memories: Memory[];
  recipes: Recipe[];
}

/**
 * A fresh empty mind. This must be a factory, not a shared constant: a shallow
 * `{ ...EMPTY }` copy still shares the same arrays, so every store would push
 * into one global list and resurrect deleted records.
 */
function emptyMind(): Mind {
  return {
    personas: [],
    memories: [],
    recipes: [],
  };
}

export class MindStore {
  // Plain field, not a TS parameter property: node's type-stripping loader
  // (used by the test runner) cannot parse parameter properties.
  private readonly dataDir: string;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
  }

  private get file(): string {
    return path.join(this.dataDir, 'mind.json');
  }

  read(): Mind {
    try {
      if (!fs.existsSync(this.file)) return emptyMind();
      const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return {
        personas: Array.isArray(parsed.personas) ? parsed.personas : [],
        memories: Array.isArray(parsed.memories) ? parsed.memories : [],
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
      };
    } catch {
      // A corrupt file must not brick the app; start clean rather than crash.
      return emptyMind();
    }
  }

  private write(doc: Mind): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(doc, null, 2), 'utf8');
  }

  /** The persona the agent speaks with. Only one is active at a time. */
  activePersona(): Persona | null {
    const list = this.read().personas;
    return list.length ? list[list.length - 1] : null;
  }

  savePersona(input: { id?: string; name: string; content: string }): Persona {
    const doc = this.read();
    const now = new Date().toISOString();
    const existing = input.id ? doc.personas.find((p) => p.id === input.id) : undefined;
    const persona: Persona = {
      id: existing?.id ?? randomUUID(),
      name: input.name.trim() || 'Trolly',
      content: input.content,
      updatedAt: now,
    };
    if (existing) {
      doc.personas = doc.personas.map((p) => (p.id === persona.id ? persona : p));
    } else {
      doc.personas.push(persona);
    }
    this.write(doc);
    return persona;
  }

  saveMemory(input: { id?: string; title: string; content: string; tags?: string[] }): Memory {
    const doc = this.read();
    const existing = input.id ? doc.memories.find((m) => m.id === input.id) : undefined;
    const memory: Memory = {
      id: existing?.id ?? randomUUID(),
      title: input.title.trim() || 'Untitled',
      content: input.content,
      tags: input.tags ?? existing?.tags ?? [],
      updatedAt: new Date().toISOString(),
    };
    if (existing) {
      doc.memories = doc.memories.map((m) => (m.id === memory.id ? memory : m));
    } else {
      doc.memories.push(memory);
    }
    this.write(doc);
    return memory;
  }

  deleteMemory(id: string): void {
    const doc = this.read();
    doc.memories = doc.memories.filter((m) => m.id !== id);
    this.write(doc);
  }

  saveRecipe(input: { id?: string; title: string; prompt: string }): Recipe {
    const doc = this.read();
    const existing = input.id ? doc.recipes.find((r) => r.id === input.id) : undefined;
    const recipe: Recipe = {
      id: existing?.id ?? randomUUID(),
      title: input.title.trim() || 'Untitled',
      prompt: input.prompt,
      updatedAt: new Date().toISOString(),
    };
    if (existing) {
      doc.recipes = doc.recipes.map((r) => (r.id === recipe.id ? recipe : r));
    } else {
      doc.recipes.push(recipe);
    }
    this.write(doc);
    return recipe;
  }

  deleteRecipe(id: string): void {
    const doc = this.read();
    doc.recipes = doc.recipes.filter((r) => r.id !== id);
    this.write(doc);
  }
}
