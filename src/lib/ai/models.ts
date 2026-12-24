import type { ModelDefinition, ModelId } from "./types";

export const MODEL_DEFINITIONS: Record<ModelId, ModelDefinition> = {
  ZENGPT: {
    id: "ZENGPT",
    displayName: "ZenGPT",
    description: "Fast conversational, coding and productivity assistant.",
    defaultTemperature: 0.7,
    maxTokens: 4096,
  },
  BROXY: {
    id: "BROXY",
    displayName: "Broxy",
    description: "Deep analysis, document understanding and structured writing.",
    defaultTemperature: 0.4,
    maxTokens: 8192,
  },
  PROXY: {
    id: "PROXY",
    displayName: "Proxy",
    description: "Multimodal and creative assistant with file and web-search integrations.",
    defaultTemperature: 0.8,
    maxTokens: 8192,
  },
};

export function isModelId(value: string): value is ModelId {
  return Object.prototype.hasOwnProperty.call(MODEL_DEFINITIONS, value);
}