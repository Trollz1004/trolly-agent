import { app, BrowserView, BrowserWindow, globalShortcut, ipcMain, shell, Tray, Menu, nativeImage } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { McpSupervisor } from './mcp-supervisor.ts';
import { OllamaClient } from './ollama.ts';
import { ComfyClient } from './comfy.ts';
import { RenderSafetyInspector } from './render-safety.ts';
import { HermesSafetyAlerter } from './safety-alert.ts';
import { JevTaskRouter } from './task-router.ts';
import { StudioStore } from './studio.ts';
import { HermesReviewer } from './hermes-review.ts';
import { SpeechClient } from './speech.ts';
import { MindStore } from './mind.ts';
import { isLocalAudioTranscriptionRequest } from '../../src/lib/audio-transcription.ts';
import {
  assertCleanPrompt,
  assertCleanResponse,
  assertMcpToolOutput,
  assertStandardMediaPrompt,
} from '../../src/lib/content-policy.ts';
import { GLANCE_NEWS_URL } from '../../src/lib/glance-cover.ts';
import { harnessById } from '../../src/lib/harness.ts';
import { AgentRegistry } from './agent-registry.ts';
import { ProviderClient } from './provider.ts';
import { WorkspaceStore } from './workspace.ts';
import { resolveTrollyDataPaths } from './data-paths.ts';
import { COMFY_MCP_MODEL, comfyToolMenu } from '../../src/lib/comfy-mcp.ts';

const __dirname_ = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname_, '..', '..', '..');

/** App state stays in its local data directory or a user-configured override. */
const DATA_PATHS = resolveTrollyDataPaths(app.getPath('userData'), process.env);
const DATA_DIR = DATA_PATHS.dataDir;

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let supervisor: McpSupervisor | null = null;

const ollama = new OllamaClient('http://127.0.0.1:11434');
const provider = new ProviderClient();
const agents = new AgentRegistry(DATA_DIR);
const workspace = new WorkspaceStore(DATA_DIR);
const router = new JevTaskRouter('http://127.0.0.1:11434', process.env.TROLLY_PANDA_URL || 'http://127.0.0.1:48710');
const comfy = new ComfyClient(
  'http://127.0.0.1:8188',
  DATA_DIR,
  // Every generated image passes this local check before it is saved or shown.
  new RenderSafetyInspector(
    'http://127.0.0.1:11434',
    process.env.TROLLY_SAFETY_VISION_MODEL || 'robit/ornith-1.5-obliterated:9b',
    DATA_DIR,
    // Text-only alerts to Josh through Hermes' own messaging channel.
    new HermesSafetyAlerter(process.env.TROLLY_HERMES_BIN || 'hermes', process.env.TROLLY_SAFETY_ALERT_TARGET || 'telegram'),
  ),
);
const speech = new SpeechClient(DATA_DIR, (status) => {
  mainWindow?.webContents.send('trolly:speech:status', status);
});
const mind = new MindStore(DATA_DIR);
const studio = new StudioStore(DATA_PATHS.studioDir, { sourceRoot: APP_ROOT });
const hermes = new HermesReviewer(process.env.TROLLY_HERMES_URL || 'http://127.0.0.1:8645');

let glanceCover: BrowserView | null = null;

function showGlance(): void {
  if (!mainWindow) return;
  if (!glanceCover) {
    glanceCover = new BrowserView({
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    mainWindow.addBrowserView(glanceCover);
    const [width, height] = mainWindow.getContentSize();
    glanceCover.setBounds({ x: 0, y: 0, width, height });
    glanceCover.setAutoResize({ width: true, height: true });
    glanceCover.setBackgroundColor('#111111');
    glanceCover.webContents.on('before-input-event', (_event, input) => {
      if (input.type === 'keyDown' && (input.key === 'Escape' || (input.control && input.alt && input.key.toLowerCase() === 'g'))) {
        hideGlance();
      }
    });
    void glanceCover.webContents.loadURL(GLANCE_NEWS_URL).catch(() => {});
  }
  mainWindow?.webContents.setAudioMuted(true);
}

function hideGlance(): void {
  if (!mainWindow || !glanceCover) return;
  try {
    mainWindow.removeBrowserView(glanceCover);
    glanceCover.webContents.close();
  } catch { /* window may already be gone */ }
  glanceCover = null;
  mainWindow.webContents.setAudioMuted(false);
}

function toggleGlance(): void {
  if (glanceCover) hideGlance();
  else showGlance();
}

async function runChatWithPolicy(messages: any[], send: () => Promise<string>, allowAudio = false): Promise<string> {
  const lastUser = [...(messages ?? [])].reverse().find((message: any) => message.role === 'user');
  const userText = String(lastUser?.content ?? '');
  if (!allowAudio && (messages ?? []).some((message: any) => Array.isArray(message.images) && message.images.length)) {
    throw new Error('Chat image attachments cannot be checked for content yet. Remove the attachment before sending.');
  }
  assertCleanPrompt(userText);

  const reply = await send();
  assertCleanResponse(reply);
  return reply;
}

function screenToolText(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  if (typeof text !== 'string') throw new Error('MCP output could not be safely inspected.');
  assertMcpToolOutput(text);
  return text;
}

/** One tool round on the trained Comfy model. No call unless that server is connected. */
async function runComfyMcpChat(input: { model: string; messages: any[]; temperature?: number; maxTokens?: number }): Promise<string> {
  const lastUser = [...(input.messages ?? [])].reverse().find((message: any) => message.role === 'user');
  const userText = String(lastUser?.content ?? '');
  if ((input.messages ?? []).some((message: any) => Array.isArray(message.images) && message.images.length)) {
    throw new Error('Chat image attachments cannot be checked for content yet. Remove the attachment before sending.');
  }
  assertCleanPrompt(userText);
  assertStandardMediaPrompt(userText);

  const servers = supervisor?.listServers() ?? [];
  const listed = await Promise.all(servers.map(async (server) => {
    const tools = await supervisor?.listTools(server.id) ?? [];
    return tools.map((tool) => ({ serverId: server.id, ...tool }));
  }));
  const menu = comfyToolMenu(servers, listed.flat());
  const first = await ollama.chatTurn({
    model: COMFY_MCP_MODEL,
    messages: input.messages,
    temperature: input.temperature,
    maxTokens: input.maxTokens,
    tools: menu.map((tool) => ({
      type: 'function' as const,
      function: { name: tool.wire, description: tool.description, parameters: tool.parameters },
    })),
  });
  let reply = first.content.trim() || first.thinking.trim();
  if (first.toolCalls.length) {
    const notes: string[] = [];
    for (const call of first.toolCalls.slice(0, 4)) {
      const tool = menu.find((item) => item.wire === call.function.name);
      if (!tool) throw new Error('The model named a tool that is not on the connected Comfy server.');
      const result = await supervisor?.callTool(tool.serverId, tool.name, call.function.arguments ?? {});
      const parts = (result?.content ?? []).map((item) => {
        if (item?.type !== 'text' || typeof item?.text !== 'string') {
          throw new Error('Trolly cannot classify non-text MCP output. The result was not returned.');
        }
        return screenToolText(item.text);
      });
      if (result?.structuredContent !== undefined) parts.push(screenToolText(result.structuredContent));
      notes.push(`${tool.name}: ${parts.join('\n') || (result?.isError ? 'tool error' : 'ok')}`);
    }
    const second = await ollama.chatTurn({
      model: COMFY_MCP_MODEL,
      messages: [
        ...input.messages,
        { role: 'assistant', content: first.content, tool_calls: first.toolCalls },
        { role: 'tool', content: notes.join('\n') },
      ],
      temperature: input.temperature,
      maxTokens: input.maxTokens,
    });
    reply = second.content.trim() || second.thinking.trim() || notes.join('\n');
  }
  if (!menu.length && !reply) reply = 'ComfyUI MCP is not connected. Add it and press Connect before a workflow can run.';
  assertCleanResponse(reply);
  return reply;
}


function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // Keep Electron's cache and localStorage with the configured app data.
  app.setPath('userData', path.join(DATA_DIR, 'userData'));
  app.setPath('sessionData', path.join(DATA_DIR, 'sessionData'));
  app.setPath('temp', path.join(DATA_DIR, 'temp'));
  app.setPath('logs', path.join(DATA_DIR, 'logs'));
  fs.mkdirSync(path.join(DATA_DIR, 'userData'), { recursive: true });
  fs.mkdirSync(path.join(DATA_DIR, 'temp'), { recursive: true });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    show: false,
    backgroundColor: '#0c0b09',
    title: 'Trolly Agent',
    icon: path.join(__dirname_, 'assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname_, 'preload', 'index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  const devUrl = process.env.TROLLY_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(APP_ROOT, 'dist', 'renderer', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // External links open in the real browser, never inside the app shell.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function createTray() {
  const iconPath = path.join(__dirname_, 'assets', 'tray.png');
  let image = nativeImage.createFromPath(iconPath);
  if (image.isEmpty()) image = nativeImage.createEmpty();
  tray = new Tray(image);
  tray.setToolTip('Trolly Agent');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show Trolly Agent', click: () => mainWindow?.show() },
      { label: 'News cover · Ctrl+Alt+G', click: () => toggleGlance() },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]),
  );
  tray.on('click', () => mainWindow?.show());
}

/* ------------------------------------------------------------------ */
/* IPC: renderer -> main                                               */
/* ------------------------------------------------------------------ */

function registerIpc() {
  ipcMain.handle('trolly:ollama:models', async () => ollama.listModels());
  ipcMain.handle('trolly:ollama:chat', async (_e, payload) => {
    const audioTranscription = isLocalAudioTranscriptionRequest(payload);
    return runChatWithPolicy(payload?.messages, () => ollama.chat(payload), audioTranscription);
  });
  ipcMain.handle('trolly:ollama:pull', async (_e, name: string) => ollama.pullModel(name));
  ipcMain.handle('trolly:ollama:delete', async (_e, name: string) => ollama.deleteModel(name));
  ipcMain.handle('trolly:provider:models', async (_e, input) => provider.listModels(input));
  ipcMain.handle('trolly:provider:chat', async (_e, input) => {
    if (input?.model === COMFY_MCP_MODEL && harnessById(input.provider).adapter === 'ollama') {
      return runComfyMcpChat(input);
    }
    return runChatWithPolicy(input?.messages, () => provider.chat(input));
  });
  ipcMain.handle('trolly:agents:list', async () => ({ profiles: agents.list(), error: agents.error() }));
  ipcMain.handle('trolly:workspace:list', async () => workspace.list());
  ipcMain.handle('trolly:workspace:create', async (_e, input) => workspace.create(input));
  ipcMain.handle('trolly:workspace:status', async (_e, input) => workspace.setStatus(input.id, input.status));
  ipcMain.handle('trolly:workspace:delete', async (_e, id: string) => workspace.delete(id));
  ipcMain.handle('trolly:router:classify', async (_e, prompt: string) => {
    assertCleanPrompt(prompt);
    return router.classify(prompt);
  });
  ipcMain.handle('trolly:comfy:status', async () => comfy.status());
  ipcMain.handle('trolly:comfy:generate', async (_e, payload) => {
    assertStandardMediaPrompt(String(payload?.positive ?? ''));
    return comfy.generate(payload);
  });
  ipcMain.handle('trolly:comfy:inventory', async () => comfy.inventory());
  ipcMain.handle('trolly:comfy:outputs', async (_e, limit) => comfy.outputs(limit));

  ipcMain.handle('trolly:mcp:list', async () => supervisor?.listServers() ?? []);
  ipcMain.handle('trolly:mcp:error', async () => supervisor?.error() ?? '');
  ipcMain.handle('trolly:mcp:connect', async (_e, id: string) => supervisor?.connect(id));
  ipcMain.handle('trolly:mcp:disconnect', async (_e, id: string) => supervisor?.disconnect(id));
  ipcMain.handle('trolly:mcp:tools', async (_e, id: string) => supervisor?.listTools(id) ?? []);
  ipcMain.handle('trolly:mcp:call', async (_e, payload) => {
    const result = await supervisor?.callTool(payload.id, payload.name, payload.args);
    for (const item of result?.content ?? []) {
      if (item?.type !== 'text' || typeof item?.text !== 'string') {
        throw new Error('Trolly cannot classify non-text MCP output. The result was not returned.');
      }
      assertMcpToolOutput(item.text);
    }
    if (result?.structuredContent !== undefined) {
      const structuredText = JSON.stringify(result.structuredContent);
      if (typeof structuredText !== 'string') throw new Error('MCP output could not be safely inspected.');
      assertMcpToolOutput(structuredText);
    }
    return result;
  });
  ipcMain.handle('trolly:mcp:add', async (_e, input) => supervisor?.addServer(input));
  ipcMain.handle('trolly:mcp:remove', async (_e, id: string) => supervisor?.removeServer(id));
  ipcMain.handle('trolly:speech:voices', async () => speech.voices());
  ipcMain.handle('trolly:speech:speak', async (_e, payload) => speech.speak(payload?.text, payload));
  ipcMain.handle('trolly:mind:read', async () => mind.read());
  ipcMain.handle('trolly:mind:persona', async () => mind.activePersona());
  ipcMain.handle('trolly:mind:persona:save', async (_e, payload) => mind.savePersona(payload));
  ipcMain.handle('trolly:mind:memory:save', async (_e, payload) => mind.saveMemory(payload));
  ipcMain.handle('trolly:mind:memory:delete', async (_e, id: string) => mind.deleteMemory(id));
  ipcMain.handle('trolly:mind:recipe:save', async (_e, payload) => mind.saveRecipe(payload));
  ipcMain.handle('trolly:mind:recipe:delete', async (_e, id: string) => mind.deleteRecipe(id));
  ipcMain.handle('trolly:glance:toggle', async () => { toggleGlance(); return { covered: !!glanceCover }; });
  ipcMain.handle('trolly:paths', async () => ({ dataDir: DATA_DIR, appRoot: APP_ROOT }));
  ipcMain.handle('trolly:studio:read', async () => studio.read());
  ipcMain.handle('trolly:studio:garment:save', async (_e, payload) => studio.saveGarment(payload));
  ipcMain.handle('trolly:studio:actor:save', async (_e, payload) => studio.saveActor(payload));
  ipcMain.handle('trolly:studio:scene:save', async (_e, payload) => studio.saveScene(payload));
  ipcMain.handle('trolly:studio:asset:upload', async (_e, payload) => studio.uploadAsset(payload));
  ipcMain.handle('trolly:studio:asset:read', async (_e, filePath: string) => studio.readAsset(filePath));
  ipcMain.handle('trolly:hermes:status', async () => hermes.status());
  ipcMain.handle('trolly:hermes:review', async (_e, packet) => hermes.review(packet));
}

app.whenReady().then(async () => {
  ensureDataDir();
  agents.load();
  registerIpc();

  supervisor = new McpSupervisor(path.join(DATA_DIR, 'mcp-servers.json'));
  await supervisor.load();
  supervisor.on('servers-changed', () => {
    mainWindow?.webContents.send('trolly:mcp:changed', supervisor!.listServers());
  });

  // Tool servers stay disconnected until the user presses Connect.

  createWindow();
  createTray();
  if (!globalShortcut.register('Control+Alt+G', toggleGlance)) {
    console.warn('News cover hotkey Ctrl+Alt+G could not be registered; the top-bar control remains available.');
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', async () => {
  globalShortcut.unregisterAll();
  await supervisor?.shutdown();
});
