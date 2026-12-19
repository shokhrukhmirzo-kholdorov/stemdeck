# StemDeck

**Split any song into stems in your browser, then practice and mash up.**
No server, no upload, no account. Free and open source (MIT).

**Live:** https://shokhrukhmirzo-kholdorov.github.io/stemdeck/

> Work in progress: v0.1 is being built. See [PROGRESS.md](PROGRESS.md).

## What it does

- **Studio**: drop an audio file you own and get 6 stems (drums, bass, vocals, guitar, piano, other) with the open [HTDemucs](https://github.com/facebookresearch/demucs) model, running on your GPU through WebGPU.
- **Practice**: slow down, loop and transpose a stem without changing its pitch or tempo.
- **Mashup** (planned for v0.2).

Your audio never leaves your device. Only use audio you have the rights to.

## Run locally

```bash
npm install
npm run dev
```

Windows: double-click `dev.bat`.

## License

MIT. The separation model is [kramp/htdemucs-6s-webgpu-onnx](https://huggingface.co/kramp/htdemucs-6s-webgpu-onnx) (MIT), an ONNX export of Meta's HTDemucs.
