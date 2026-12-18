import { runMockCall } from "./mock.js";
import { provisionBolnaAgent, startBolnaOutboundCall, handleBolnaWebhook } from "./bolna.js";
import { provisionVapiAssistant, startVapiOutboundCall, handleVapiWebhook } from "./vapi.js";
import {
  startRetellOutboundCall,
  handleRetellWebhook,
  startTwilioOutboundCall,
} from "./others.js";

export async function dispatchOutboundCall({ client, patient, call, smsFallback, publicBaseUrl, onComplete }) {
  const effectiveProvider = client.mode === "sandbox" ? "mock" : client.voice_provider || "mock";

  if (effectiveProvider === "mock") {
    return {
      provider: "mock",
      ...(await runMockCall({ client, patient, call, smsFallback, direction: "outbound", onComplete })),
    };
  }
  if (effectiveProvider === "bolna") {
    return { provider: "bolna", ...(await startBolnaOutboundCall({ client, patient, call, publicBaseUrl })) };
  }
  if (effectiveProvider === "vapi") {
    return { provider: "vapi", ...(await startVapiOutboundCall({ client, patient, call, publicBaseUrl })) };
  }
  if (effectiveProvider === "retell") {
    return { provider: "retell", ...(await startRetellOutboundCall({ client, patient, call, publicBaseUrl })) };
  }
  if (effectiveProvider === "twilio") {
    return { provider: "twilio", ...(await startTwilioOutboundCall({ client, patient, call, publicBaseUrl })) };
  }
  throw new Error(`Unsupported provider: ${effectiveProvider}`);
}

export {
  runMockCall,
  provisionBolnaAgent,
  handleBolnaWebhook,
  provisionVapiAssistant,
  handleVapiWebhook,
  handleRetellWebhook,
};
