import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_FILE_PATH = path.join(__dirname, ".provider-config.json");

export interface ProviderConfiguration {
  activeProvider: string;
  selectedModel: string;
  timeout: number;
  apiKeys: Record<string, string>;
}

export class ProviderConfigManager {
  private static instance: ProviderConfigManager;
  private runtimeConfig: Partial<ProviderConfiguration> = {};
  private savedConfig: Partial<ProviderConfiguration> = {};

  private constructor() {
    this.loadSavedConfig();
  }

  public static getInstance(): ProviderConfigManager {
    if (!this.instance) {
      this.instance = new ProviderConfigManager();
    }
    return this.instance;
  }

  private loadSavedConfig() {
    try {
      if (fs.existsSync(CONFIG_FILE_PATH)) {
        const data = fs.readFileSync(CONFIG_FILE_PATH, "utf-8");
        this.savedConfig = JSON.parse(data);
      }
    } catch (err) {
      console.error("Failed to load saved provider config:", err);
    }
  }

  private saveConfig() {
    try {
      fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(this.savedConfig, null, 2), "utf-8");
    } catch (err) {
      console.error("Failed to save provider config:", err);
    }
  }

  public getConfig(): ProviderConfiguration {
    // Priority: Env Vars -> Saved Backend Config -> Runtime Config
    
    // Default values
    const config: ProviderConfiguration = {
      activeProvider: "NVIDIA NIM",
      selectedModel: "nvidia/nemotron-3-ultra-550b-a55b",
      timeout: 30000,
      apiKeys: {}
    };

    // 1. Saved Config
    if (this.savedConfig.activeProvider) config.activeProvider = this.savedConfig.activeProvider;
    if (this.savedConfig.selectedModel) config.selectedModel = this.savedConfig.selectedModel;
    if (this.savedConfig.timeout) config.timeout = this.savedConfig.timeout;
    if (this.savedConfig.apiKeys) config.apiKeys = { ...this.savedConfig.apiKeys };

    // 2. Env Vars (Override API keys if present)
    if (process.env.NVIDIA_API_KEY) config.apiKeys["NVIDIA NIM"] = process.env.NVIDIA_API_KEY;
    if (process.env.GEMINI_API_KEY) config.apiKeys["Gemini API"] = process.env.GEMINI_API_KEY;
    if (process.env.OPENAI_API_KEY) config.apiKeys["OpenAI API"] = process.env.OPENAI_API_KEY;
    if (process.env.ANTHROPIC_API_KEY) config.apiKeys["Anthropic API"] = process.env.ANTHROPIC_API_KEY;

    // 3. Runtime Memory (Highest priority for the current active session)
    if (this.runtimeConfig.activeProvider) config.activeProvider = this.runtimeConfig.activeProvider;
    if (this.runtimeConfig.selectedModel) config.selectedModel = this.runtimeConfig.selectedModel;
    if (this.runtimeConfig.timeout) config.timeout = this.runtimeConfig.timeout;
    if (this.runtimeConfig.apiKeys) {
      config.apiKeys = { ...config.apiKeys, ...this.runtimeConfig.apiKeys };
    }

    return config;
  }

  public getApiKey(provider: string): string | undefined {
    return this.getConfig().apiKeys[provider];
  }

  public updateRuntimeConfig(updates: Partial<ProviderConfiguration>) {
    if (updates.activeProvider) this.runtimeConfig.activeProvider = updates.activeProvider;
    if (updates.selectedModel) this.runtimeConfig.selectedModel = updates.selectedModel;
    if (updates.timeout) this.runtimeConfig.timeout = updates.timeout;
    if (updates.apiKeys) {
      this.runtimeConfig.apiKeys = { ...this.runtimeConfig.apiKeys, ...updates.apiKeys };
      
      // Also persist to backend storage to save developer time
      this.savedConfig.apiKeys = { ...this.savedConfig.apiKeys, ...updates.apiKeys };
      this.saveConfig();
    }
  }

  public getMaskedConfig(): ProviderConfiguration {
    const config = this.getConfig();
    const maskedKeys: Record<string, string> = {};
    
    for (const [provider, key] of Object.entries(config.apiKeys)) {
      if (key && key.length > 8) {
        maskedKeys[provider] = `${key.substring(0, 4)}...${key.substring(key.length - 4)}`;
      } else if (key) {
        maskedKeys[provider] = "****";
      }
    }
    
    return {
      ...config,
      apiKeys: maskedKeys
    };
  }
}
