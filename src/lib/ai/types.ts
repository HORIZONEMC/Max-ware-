export type ModelId = "ZENGPT" | "BROXY" | "PROXY";
export type ChatRole = "system" | "user" | "assistant";
export type ChatContent =
  | string
  | Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    >;

export interface ChatMessage {
  role: ChatRole;
  content: ChatContent;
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