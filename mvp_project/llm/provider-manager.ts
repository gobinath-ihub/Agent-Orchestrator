import { ILLMProvider, ModelMetadata } from "./interfaces/llm-provider.js";
import { ProviderConfigManager } from "./provider-config.js";
import { ProviderFactory } from "./provider-factory.js";

export interface ProviderStatus {
  activeProvider: string;
  selectedModel: string;
  health: "Healthy" | "Unhealthy" | "Unknown";
  averageResponseTime: number;
  lastSuccessfulRequest: string | null;
  totalRequests: number;
  failedRequests: number;
}

export class ProviderManager {
  private static instance: ProviderManager;
  private currentProviderName: string = "";
  private currentProviderInstance: ILLMProvider | null = null;

  private stats = {
    totalRequests: 0,
    failedRequests: 0,
    cumulativeResponseTime: 0,
    lastSuccessfulRequest: null as Date | null
  };

  private constructor() {}

  public static getInstance(): ProviderManager {
    if (!this.instance) {
      this.instance = new ProviderManager();
    }
    return this.instance;
  }

  public getActiveProvider(): ILLMProvider {
    const config = ProviderConfigManager.getInstance().getConfig();
    if (this.currentProviderName !== config.activeProvider || !this.currentProviderInstance) {
      this.currentProviderName = config.activeProvider;
      this.currentProviderInstance = ProviderFactory.createProvider(this.currentProviderName);
    }
    return this.currentProviderInstance;
  }

  public getStatus(): ProviderStatus {
    const config = ProviderConfigManager.getInstance().getConfig();
    const successfulRequests = this.stats.totalRequests - this.stats.failedRequests;
    const avg = successfulRequests > 0 ? Math.round(this.stats.cumulativeResponseTime / successfulRequests) : 0;
    
    return {
      activeProvider: config.activeProvider,
      selectedModel: config.selectedModel || "Default",
      health: "Unknown", // Can be dynamically tested by the frontend
      averageResponseTime: avg,
      lastSuccessfulRequest: this.stats.lastSuccessfulRequest ? this.stats.lastSuccessfulRequest.toISOString() : null,
      totalRequests: this.stats.totalRequests,
      failedRequests: this.stats.failedRequests
    };
  }

  public async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    const provider = this.getActiveProvider();
    const config = ProviderConfigManager.getInstance().getConfig();
    
    console.log("================== LLM REQUEST ==================");
    console.log(`Provider: ${config.activeProvider}`);
    console.log(`Model: ${config.selectedModel}`);
    console.log(`Request Timestamp: ${new Date().toISOString()}`);
    console.log(`Prompt Size (chars): ${systemPrompt.length + userPrompt.length}`);
    
    this.stats.totalRequests++;
    const startTime = Date.now();

    try {
      const response = await provider.generate(systemPrompt, userPrompt);
      const latency = Date.now() - startTime;
      
      this.stats.cumulativeResponseTime += latency;
      this.stats.lastSuccessfulRequest = new Date();

      console.log(`Response Timestamp: ${new Date().toISOString()}`);
      console.log(`Latency: ${latency}ms`);
      console.log(`Response Size (chars): ${response.length}`);
      console.log(`Status: Success`);
      console.log("================== LLM RESPONSE ==================");
      
      return response;
    } catch (err: any) {
      this.stats.failedRequests++;
      const latency = Date.now() - startTime;
      
      console.log(`Response Timestamp: ${new Date().toISOString()}`);
      console.log(`Latency: ${latency}ms`);
      console.log(`Status: Failed`);
      console.error(`Error Details:`, err);
      console.log("=================================================");
      
      throw err;
    }
  }
}
