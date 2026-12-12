# Flowmind

Flowmind is a private-by-design AI thinking space. The model runs in your browser using WebGPU, so there is no API key, sign-up, or server handling your chats.

## Try it

Open [flowmind](https://techbenedict1-gif.github.io/flowmind/) in a recent Chrome or Edge browser on a WebGPU-capable device. The first chat downloads the model to your browser; subsequent chats reuse the cached model. Conversation history is saved in local browser storage.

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
- WebGPU is required. Model loading and generation performance depend on your device.
- This repository deploys the static site to GitHub Pages on every push to `main`.
