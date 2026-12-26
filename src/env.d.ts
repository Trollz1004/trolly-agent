/** The typed surface the preload script exposes to the renderer. */
import type { NewActor, NewGarment, NewScene, StudioDoc } from './lib/studio-types.ts';
import type { AgentProfile } from './lib/agency-roster.ts';
import type { HarnessId } from './lib/harness.ts';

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
  enabled: boolean;
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  error?: string;
  toolCount?: number;
  serverInfo?: { name?: string; version?: string };
}

export interface OllamaModel {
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

export interface MindDoc {
  personas: Persona[];
  memories: Memory[];
  recipes: Recipe[];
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
    /** `reviewed` is true only for images the local safety check passed in this session. */
    outputs(limit?: number): Promise<{ filename: string; url: string; reviewed: boolean }[]>;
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
    }): Promise<{ promptId: string; file: string; url: string; kind?: string; reviewed: boolean }>;
  };
  mcp: {
    list(): Promise<McpServerState[]>;
    error(): Promise<string>;
    connect(id: string): Promise<McpServerState[]>;
    disconnect(id: string): Promise<McpServerState[]>;
    tools(id: string): Promise<McpTool[]>;
    call(id: string, name: string, args?: Record<string, unknown>): Promise<{ content?: { type: string; text: string }[] }>;
    add(input: { name: string; command: string; args?: string[] }): Promise<McpServerState[]>;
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
  hermes: {
    status(): Promise<{ online: boolean; model?: string; error?: string }>;
    review(packet: { feature: string; checks: string[]; counts?: Record<string, number> }): Promise<{ review: string; model: string; sanitized: true }>;
  };
  glance: {
    toggle(): Promise<{ covered: boolean }>;
  };
  paths(): Promise<{ dataDir: string; appRoot: string }>;
}

declare global {
  interface Window {
    trolly: TrollyBridge;
  }
}
