export type ModelId = "ZENGPT" | "BROXY" | "PROXY";
export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ModelRequest {
  model: ModelId;
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
  signal?: AbortSignal;
}

export interface ModelAdapter {
  generate(request: ModelRequest): Promise<string>;
  stream(request: ModelRequest): AsyncIterable<string>;
}

export interface ModelDefinition {
  id: ModelId;
  displayName: string;
  description: string;
  defaultTemperature: number;
  maxTokens: number;
}