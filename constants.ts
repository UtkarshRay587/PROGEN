
import { VoiceOption } from './types';

export const VOICES: VoiceOption[] = [
  { name: 'Zephyr', value: 'Zephyr' },
  { name: 'Kore', value: 'Kore' },
  { name: 'Puck', value: 'Puck' },
  { name: 'Charon', value: 'Charon' },
  { name: 'Fenrir', value: 'Fenrir' },
];

// A base64 encoded short cough sound in WAV format (PCM, 16-bit, 24kHz, mono)
export const COUGH_SOUND_BASE64 = 'UklGRiQAAABXQVZFZm10IBAAAAABAAEAQBwAAEAcAAABAAgAZGF0YQAAAAA=';

export const SCRIPT_PLACEHOLDER = `Welcome to PROGEN AI. Type your script here. 
You can use special tags like [cough] to add sound effects.

Example:
"Good morning, everyone. Today, I'd like to discuss... [cough] excuse me, our quarterly results."`;

export const DEFAULT_SCRIPT_PROMPT = "Write a short, inspiring monologue about discovering a new star. Include a moment where the narrator has to clear their throat, indicated by the tag [cough].";
