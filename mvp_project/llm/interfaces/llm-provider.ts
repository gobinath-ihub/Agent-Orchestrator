export interface ModelMetadata {
  id: string;
  contextWindow?: number;
  provider: string;
  modelVersion?: string;
  capabilities: string[];
  status: "Active" | "Deprecated" | "Preview";
}

export interface ILLMProvider {
  initialize(): Promise<void>;
  generate(systemPrompt: string, userPrompt: string): Promise<string>;
  stream(systemPrompt: string, userPrompt: string): AsyncIterableIterator<string>;
  healthCheck(): Promise<boolean>;
  listModels(): Promise<ModelMetadata[]>;
  dispose(): Promise<void>;
}
