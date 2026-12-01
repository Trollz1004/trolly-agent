/** The typed surface the preload script exposes to the renderer. */
import type { NewActor, NewGarment, NewScene, StudioDoc } from './lib/studio-types.js';
import type { AgentProfile } from './lib/agency-roster.js';
import type { HarnessId } from './lib/harness.js';
export type { WorldAsset, WorldDoc } from './lib/worlds.js';
import type { LorebookRecord } from './lib/lorebook-types.js';
import type {
  OrchestrationRequest,
  OrchestrationResult,
  WorkflowGraphSnapshot,
  WorkflowSessionRecord,
} from './lib/workflow-types.js';
export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: { type?: string; properties?: Record<string, unknown>; required?: string[] };
}

export interface McpServerState {
  id: string;
  name: string;
  transport: 'stdio' | 'http';
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  error?: string;
  toolCount?: number;
  serverInfo?: { name?: string; version?: string };
}

export interface OllamaModel {
  /** Present when the model is served by ollama.com rather than this disk. */
  cloud?: boolean;
  remoteModel?: string;
  name: string;
  size: number;
  contextLength?: number;
  family?: string;
}

export type WorkspaceTaskStatus = 'open' | 'in-progress' | 'done';

export interface WorkspaceTask {
  id: string;
  title: string;
  description: string;
  status: WorkspaceTaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface VaultStatus {
  hasPassword: boolean;
  unlocked: boolean;
  encryptionVersion: 0 | 1 | null;
}

export interface VaultFile {
  id: string;
  name: string;
}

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

export interface Preferences {
  adultContent: boolean;
  ageVerified: boolean;
  ageVerifiedFor?: number;
  verifiedAt?: string;
}

export interface MindDoc {
  personas: Persona[];
  memories: Memory[];
  recipes: Recipe[];
  /** User-made lorebooks; the six built-ins live in src/lib/lorebooks.ts. */
  lorebooks: LorebookRecord[];
  preferences: Preferences;
}

export interface SessionModeState {
  adult: boolean;
  ageVerified: boolean;
  epoch: number;
  visuals: 'adult' | 'protected';
  agentAvailable: true;
  speechAction: 'none' | 'stop';
}

export interface TrollyBridge {
  ollama: {
    models(): Promise<OllamaModel[]>;
    pull(name: string): Promise<void>;
    delete(name: string): Promise<void>;
    chat(payload: {
      model: string;
      messages: {
        role: 'system' | 'user' | 'assistant';
        content: string;
        /** Base64-encoded image attachments for the local vision model. */
        images?: string[];
      }[];
      purpose?: 'audio-transcription';
      temperature?: number;
      maxTokens?: number;
    }): Promise<string>;
  };
  agent: {
    chat(input: {
      model: string;
      messages: { role: 'system' | 'user' | 'assistant'; content: string; images?: string[] }[];
      temperature?: number;
      maxTokens?: number;
    }): Promise<string>;
    run(input: {
      provider: HarnessId;
      endpoint?: string;
      model: string;
      messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
      system?: string;
    }): Promise<{
      reply: string;
      steps: { id: string; server: string; name: string; args: Record<string, unknown>; result: string }[];
      stopped: 'final' | 'step-limit';
    }>;
  };
  provider: {
    models(input: { provider: HarnessId; endpoint?: string }): Promise<OllamaModel[]>;
    chat(input: {
      provider: HarnessId;
      endpoint?: string;
      model: string;
      messages: {
        role: 'system' | 'user' | 'assistant';
        content: string;
        images?: string[];
      }[];
      temperature?: number;
      maxTokens?: number;
    }): Promise<string>;
  };
  agents: {
    list(): Promise<{ profiles: AgentProfile[]; error: string }>;
  };
  agent: {
    run(input: {
      provider: HarnessId;
      endpoint?: string;
      model: string;
      messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
      system?: string;
    }): Promise<{
      reply: string;
      steps: { id: string; server: string; name: string; args: Record<string, unknown>; result: string }[];
      stopped: 'final' | 'step-limit';
    }>;
  };
  workflow: {
    run(request: OrchestrationRequest): Promise<OrchestrationResult>;
    sessions(limit?: number): Promise<WorkflowSessionRecord[]>;
    trace(id: string): Promise<WorkflowSessionRecord | undefined>;
    graph(): Promise<WorkflowGraphSnapshot>;
    summary(): Promise<{
      sessions: number;
      nodes: number;
      edges: number;
      byStatus: Record<string, number>;
    }>;
  };
  workspace: {
    list(): Promise<WorkspaceTask[]>;
    create(input: { title: string; description?: string }): Promise<WorkspaceTask>;
    setStatus(id: string, status: WorkspaceTaskStatus): Promise<WorkspaceTask>;
    delete(id: string): Promise<void>;
  };
  router: {
    classify(prompt: string): Promise<{
      task: 'avatar' | 'image' | 'video' | 'edit' | 'chat';
      backend: 'stage-vrm' | 'comfyui-image' | 'comfyui-ltxv' | 'comfyui-img2img' | 'ollama-chat';
      model: string;
      reason: string;
      prompt: string;
      source: 'jev' | 'panda' | 'fallback';
      routerModel?: string;
      specialist?: string;
    }>;
  };
  mind: {
    read(): Promise<MindDoc>;
    persona(): Promise<Persona | null>;
    savePersona(payload: { id?: string; name: string; content: string }): Promise<Persona>;
    saveMemory(payload: {
      id?: string;
      title: string;
      content: string;
      tags?: string[];
    }): Promise<Memory>;
    deleteMemory(id: string): Promise<void>;
    saveRecipe(payload: { id?: string; title: string; prompt: string }): Promise<Recipe>;
    deleteRecipe(id: string): Promise<void>;
    saveLorebook(payload: Partial<LorebookRecord> & { title: string }): Promise<LorebookRecord>;
    deleteLorebook(id: string): Promise<void>;
    readPrefs(): Promise<Preferences>;
    verifyAge(birthDate: string): Promise<Preferences>;
    setAdultContent(enabled: boolean): Promise<Preferences>;
    resetVerification(): Promise<Preferences>;
  };
  speech: {
    voices(): Promise<{ id: string; name: string; culture: string; gender: 'female'; engine: 'kokoro'; description: string }[]>;
    onStatus(cb: (status: { state: 'idle' | 'loading' | 'ready' | 'generating' | 'error'; message: string }) => void): () => void;
    speak(payload: { text: string; voice?: string; rate?: number; volume?: number }): Promise<{
      file: string;
      bytes: number;
      voice: string;
      /** WAV samples used both for playback and real-time VRM lip sync. */
      audioBase64: string;
    }>;
  },
  comfy: {
    status(): Promise<{ online: boolean; comfyuiVersion?: string; device?: string; vramTotal?: number; vramFree?: number; error?: string }>;
    inventory(): Promise<{
      checkpoints: string[];
      diffusionModels: string[];
      textEncoders: string[];
      vaes: string[];
    }>;
    outputs(limit?: number): Promise<{ filename: string; url: string }[]>;
    generate(payload: {
      positive: string;
      negative?: string;
      seed?: number;
      width?: number;
      height?: number;
      steps?: number;
      cfg?: number;
      sampler?: string;
      checkpoint?: string;
      filenamePrefix?: string;
      mode?: 'image' | 'video';
      duration?: number;
    }): Promise<{ promptId: string; file: string; url: string; kind?: string }>;
    generateAfterDark(payload: {
      positive?: string;
      negative?: string;
      reference: { name: string; dataBase64: string };
      seed?: number;
      width?: number;
      height?: number;
      steps?: number;
      cfg?: number;
      sampler?: string;
      scheduler?: string;
      checkpoint?: string;
      denoise?: number;
    }): Promise<
      | { kind: 'visible'; result: { promptId: string; file: string; url: string; kind: 'image'; outputDir: string } }
      | { kind: 'suppressed' }
    >;
  };
  mcp: {
    list(): Promise<McpServerState[]>;
    error(): Promise<string>;
    connect(id: string): Promise<McpServerState[]>;
    disconnect(id: string): Promise<McpServerState[]>;
    tools(id: string): Promise<McpTool[]>;
    call(id: string, name: string, args?: Record<string, unknown>): Promise<{ content?: { type: string; text: string }[] }>;
    add(input: {
      name: string;
      command?: string;
      args?: string[];
      transport?: 'stdio' | 'http';
      url?: string;
    }): Promise<McpServerState[]>;
    remove(id: string): Promise<McpServerState[]>;
    onChanged(cb: (servers: McpServerState[]) => void): () => void;
  };
  studio: {
    read(): Promise<StudioDoc>;
    saveGarment(payload: NewGarment): Promise<StudioDoc['garments'][number]>;
    saveActor(payload: NewActor): Promise<StudioDoc['actors'][number]>;
    saveScene(payload: NewScene): Promise<StudioDoc['scenes'][number]>;
    uploadAsset(payload: { name: string; dataBase64: string; kind: 'image' | 'model' }): Promise<{ path: string; url: string; name: string }>;
    readAsset(filePath: string): Promise<{ name: string; dataBase64: string }>;
  };
  media: {
    backends(): Promise<{
      id: 'comfyui' | 'studio' | 'maestro';
      online: boolean;
      detail: string;
      models: string[];
      error?: string;
    }[]>;
  };
  worlds: {
    list(): Promise<WorldDoc[]>;
    scenery(worldId: string, variant: number): Promise<WorldDoc>;
    generateStarters(payload: { worldId: string; lorebookId: string; backend?: string }): Promise<{ lorebookId: string; assets: WorldAsset[]; plan?: string[] }>;
  };
  hermes: {
    status(): Promise<{ online: boolean; model?: string; error?: string }>;
    review(packet: { feature: string; checks: string[]; counts?: Record<string, number> }): Promise<{ review: string; model: string; sanitized: true }>;
  };
  mode: {
    state(): Promise<SessionModeState>;
    setAdult(enabled: boolean): Promise<SessionModeState>;
    clean(): Promise<SessionModeState>;
    acknowledgeClean(epoch: number): Promise<SessionModeState>;
    onChanged(cb: (state: SessionModeState) => void): () => void;
  };
  glance: {
    toggle(): Promise<{ covered: boolean }>;
  };
  vault: {
    status(): Promise<VaultStatus>;
    lock(): Promise<VaultStatus>;
    setPassword(password: string): Promise<VaultStatus>;
    unlock(password: string, confirmMigration?: boolean): Promise<VaultStatus>;
    changePassword(current: string, next: string, confirmMigration?: boolean): Promise<VaultStatus>;
    reset(password: string): Promise<VaultStatus>;
    list(): Promise<VaultFile[]>;
    add(payload: { name: string; dataBase64: string }): Promise<VaultFile>;
    read(id: string): Promise<{ id: string; name: string; dataBase64: string } | null>;
    remove(id: string): Promise<void>;
  };
  paths(): Promise<{ dataDir: string; appRoot: string }>;
}

declare global {
  interface Window {
    trolly: TrollyBridge;
  }
}
