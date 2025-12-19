# TrueSource Demo - KLIPPD

A React application demonstrating the TrueSource protocol simulator with video recording, blockchain-like chaining, and tamper detection.

## Features

- **Layer 1: TEE (Trusted Execution Environment)** - Hardware-based cryptographic signing
- **Layer 2: C2PA (Coalition for Content Provenance and Authenticity)** - Immutable blockchain-like ledger
- **Layer 3: Bio-Liveness (rPPG)** - Real-time pulse detection simulation

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn/pnpm

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser and navigate to the URL shown in the terminal (typically `http://localhost:5173`)

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Usage

1. Click "INITIALIZE TRUST STREAM" to start recording
2. Allow camera access when prompted
3. Watch as blocks are added to the immutable ledger every 2 seconds
4. Use "INJECT FAKE FRAME" to simulate a tampering attack
5. Observe how the system detects the tampering and breaks the chain

## Technology Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **Lucide React** - Icons
- **Web Crypto API** - Cryptographic operations

