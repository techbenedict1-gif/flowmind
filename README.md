# Flowmind

Flowmind is a private-by-design AI thinking space. A compact model runs in your browser using WebGPU, so there is no API key, sign-up, or server handling your chats. The smaller model is chosen for quicker responses on a wider range of devices.

## Try it

Open [flowmind](https://techbenedict1-gif.github.io/flowmind/) in a recent Chrome or Edge browser on a WebGPU-capable device. The first chat downloads the compact model to your browser; subsequent chats reuse the cached model. Conversation history is saved in local browser storage.

## Run locally

```sh
npm ci
npm run dev
```

For a production build:

```sh
npm run build
npm run preview
```

## Privacy and requirements

- Inference runs locally on your device; prompts and replies are not sent to an AI service.
- The model files are downloaded from the WebLLM model host the first time and cached by your browser.
- Chats are stored in this browser only. Clearing browser storage removes them.
- WebGPU is required. The compact model and short answer limit are tuned for speed, but performance and answer quality still depend on your device.
- This repository deploys the static site to GitHub Pages on every push to `main`.
