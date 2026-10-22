export type ErrorCode = 
  | "LLM_PROVIDER_UNAVAILABLE"
  | "LLM_RATE_LIMITED"
  | "LLM_TIMEOUT"
  | "LLM_AUTHENTICATION_ERROR"
  | "LLM_INVALID_RESPONSE"
  | "ORCHESTRATION_TIMEOUT"
  | "ORCHESTRATION_FAILED"
  | "INTERNAL_SERVER_ERROR"
  | "CONCURRENT_ORCHESTRATION"
  | "ORCHESTRATION_LOCKED";

export class OrchestrationError extends Error {
  public code: ErrorCode;
  public retryable: boolean;
  public requestId?: string;
  public orchestrationId?: string;

  constructor(
    message: string, 
    code: ErrorCode, 
    retryable: boolean = false, 
    requestId?: string, 
    orchestrationId?: string
  ) {
    super(message);
    this.name = "OrchestrationError";
    this.code = code;
    this.retryable = retryable;
    this.requestId = requestId;
    this.orchestrationId = orchestrationId;
  }
}
