import { ILLMProvider, ModelMetadata } from "../interfaces/llm-provider.js";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export class GeminiProvider implements ILLMProvider {
  async initialize(): Promise<void> {}

  async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    const fullPrompt = `${systemPrompt}\n\nUser Request: ${userPrompt}`;
    try {
      const cmd = process.platform === 'win32' ? 'gemini.cmd' : 'gemini';
      const { stdout, stderr } = await execFileAsync(cmd, ["-p", fullPrompt]);
      
      if (stderr && !stdout) {
        console.warn("Gemini CLI stderr:", stderr);
      }
      return stdout.trim();
    } catch (err: any) {
      throw new Error(`Failed to execute Gemini CLI: ${err.message}`);
    }
  }

  async *stream(systemPrompt: string, userPrompt: string): AsyncIterableIterator<string> {
    throw new Error("Streaming not supported for Gemini CLI Provider.");
  }

  async healthCheck(): Promise<boolean> {
    try {
      const cmd = process.platform === 'win32' ? 'gemini.cmd' : 'gemini';
      await execFileAsync(cmd, ["--version"]);
      return true;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelMetadata[]> {
    return [
      { id: "gemini-1.5-pro", provider: "Gemini API", capabilities: ["Chat", "Reasoning"], status: "Preview" },
      { id: "gemini-1.5-flash", provider: "Gemini API", capabilities: ["Chat", "Fast"], status: "Active" }
    ];
  }

  async dispose(): Promise<void> {}
}
