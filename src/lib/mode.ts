import { reactive } from 'vue';

import type {} from '../env';

/** Shared chat settings. Content filters run in Electron main, not here. */
export const appMode = reactive({
  brainstorming: true,
  persona: '',
});

export async function loadMode(): Promise<void> {
  try {
    const persona = await window.trolly.mind.persona();
    appMode.persona = persona?.content ?? '';
  } catch {
    appMode.persona = '';
  }
}

/** A prompt reminder; hard enforcement is a limited text filter in Electron main. */
export const GENERAL_AUDIENCE_BLOCK = [
  'Keep every reply suitable for a general audience.',
  'If a request is not, say so briefly and offer to help with a reworded version.',
].join(' ');

/** The instruction block that turns on the always-on brainstorming frame. */
export const BRAINSTORM_BLOCK = [
  'Think like a collaborator, not a search engine. For anything open-ended:',
  'offer at least three genuinely different options with their trade-offs,',
  'say which one you would pick and why, push back on anything weak in the',
  'brief, and end with one concrete next step small enough to start now.',
  'Do not pad with options you would not recommend.',
].join(' ');

/** Build the system prompt for the current settings. */
export function systemPrompt(): string {
  const base = appMode.persona.trim() || 'You are Trolly, a candid companion on the local machine.';
  const parts = [base];
  if (appMode.brainstorming) parts.push(BRAINSTORM_BLOCK);
  parts.push(GENERAL_AUDIENCE_BLOCK);
  return parts.join(' ');
}
