# ModuliZero

PWA offline-first per compilare moduli scolastici e burocratici italiani.
I dati personali vivono esclusivamente sul dispositivo, cifrati at-rest.
Zero server, zero account, zero chiamate esterne runtime.

## Stack

- React + TypeScript (strict) + Vite
- Tailwind CSS + lucide-react
- vite-plugin-pwa (Workbox)
- Zustand + idb + zod
- pdfjs-dist + pdf-lib + @pdf-lib/fontkit
- Web Crypto API (PBKDF2-SHA256 ≥ 210.000 iterazioni + AES-256-GCM)
- Vitest

## Sviluppo

```bash
npm install
npm run dev
```

## Test

```bash
npm test
```

## Build

```bash
npm run build
```

## Struttura

```
src/
  config/          # i18n italiano + dizionario semantico
  types/           # tipi di dominio
  core/
    crypto/        # vault crypto (PBKDF2 + AES-GCM) + backup
    pdf/           # coord transform
  detection/       # anti-noise filter, collision guard, consent grouping, value resolver
tests/             # test unitari Vitest
```
