// Offline font bundles via @fontsource. Imported once here, Vite bundles
// the woff2 files. No CDN dependency — critical for offline-first.

import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';

import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';

import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/600.css';

import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/500.css';
import '@fontsource/open-sans/600.css';

import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';

import '@fontsource/lora/400.css';
import '@fontsource/lora/500.css';
import '@fontsource/lora/600.css';

import '@fontsource/merriweather/400.css';
import '@fontsource/merriweather/500.css';
import '@fontsource/merriweather/600.css';

import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/500.css';
import '@fontsource/source-serif-4/600.css';

import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';

import '@fontsource/fira-code/400.css';
import '@fontsource/fira-code/500.css';

export interface FontOption {
  id: string;
  label: string;
  stack: string;
  category: 'sans' | 'serif' | 'mono';
}

export const FONTS: FontOption[] = [
  {
    id: 'inter',
    label: 'Inter',
    stack: "'Inter', system-ui, -apple-system, sans-serif",
    category: 'sans',
  },
  {
    id: 'figtree',
    label: 'Figtree',
    stack: "'Figtree', system-ui, -apple-system, sans-serif",
    category: 'sans',
  },
  {
    id: 'roboto',
    label: 'Roboto',
    stack: "'Roboto', system-ui, -apple-system, sans-serif",
    category: 'sans',
  },
  {
    id: 'open-sans',
    label: 'Open Sans',
    stack: "'Open Sans', system-ui, -apple-system, sans-serif",
    category: 'sans',
  },
  {
    id: 'ibm-plex-sans',
    label: 'IBM Plex Sans',
    stack: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
    category: 'sans',
  },
  {
    id: 'lora',
    label: 'Lora',
    stack: "'Lora', Georgia, 'Times New Roman', serif",
    category: 'serif',
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    stack: "'Merriweather', Georgia, 'Times New Roman', serif",
    category: 'serif',
  },
  {
    id: 'source-serif',
    label: 'Source Serif',
    stack: "'Source Serif 4', Georgia, 'Times New Roman', serif",
    category: 'serif',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    stack: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
    category: 'mono',
  },
  {
    id: 'fira-code',
    label: 'Fira Code',
    stack: "'Fira Code', 'SF Mono', Menlo, Consolas, monospace",
    category: 'mono',
  },
];

export function getFont(id: string): FontOption {
  return FONTS.find((f) => f.id === id) ?? FONTS[0];
}
