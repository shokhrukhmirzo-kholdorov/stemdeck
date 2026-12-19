export const SAMPLE_RATE = 44100;
/** Model's fixed input length in samples (7.8 s at 44.1 kHz). */
export const SEGMENT = 343980;
export const OVERLAP = 0.25;
export const STEMS = ['drums', 'bass', 'other', 'vocals', 'guitar', 'piano'] as const;
export type StemName = (typeof STEMS)[number];

export const MODEL_URL =
  'https://huggingface.co/kramp/htdemucs-6s-webgpu-onnx/resolve/main/htdemucs_6s.onnx';
export const MODEL_BYTES = 284797240;
