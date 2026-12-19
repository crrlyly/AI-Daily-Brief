import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import type { OllamaConfig } from "../config/env.js";

const modelList = z.object({
  models: z.array(z.object({ name: z.string().min(1) })),
});

const transientStatuses = new Set([408, 500, 502, 503, 504]);
const chatReply = z.object({
  message: z.object({ content: z.string().trim().min(1) }),
});

/**
 * Build the headers used to send requests to the configured Ollama server.
 *
 * @param config The optional authentication settings.
 * @returns Headers with the token only when one was configured.
 */
function ollamaHeaders(config: OllamaConfig) {
  const headers = new Headers({ Accept: "application/json" });
  if (config.authToken) {
    const name = config.authHeader ?? "Authorization";
    headers.set(
      name,
      name.toLowerCase() === "authorization"
        ? `Bearer ${config.authToken}`
        : config.authToken,
    );
  }
  return headers;
}

/**
 * Ask the remote Ollama server for its model list and retry once on a temporary failure.
 *
 * @param config The Ollama address, optional login token and header, and request time limit.
 * @returns A promise that gives the reply as JSON. The caller still needs to check its shape.
 * The promise rejects if the request fails or the reply cannot be read as JSON.
 */
async function getModelList(config: OllamaConfig): Promise<unknown> {
  const headers = ollamaHeaders(config);

  // Give each attempt its own time limit so a timed-out first try can be retried.
  for (let attempt = 0; attempt < 2; attempt++) {
    const signal = AbortSignal.timeout(config.timeoutMs);
    let response: Response;
    try {
      // A redirect could point to another server. Keep credentials on the configured address.
      response = await fetch(`${config.apiUrl}/tags`, {
        headers,
        redirect: "manual",
        signal,
      });
    } catch {
      if (attempt === 0) {
        await delay(250);
        continue;
      }
      throw new Error(
        signal.aborted
          ? "Ollama connection timed out."
          : "Could not reach Ollama.",
      );
    }
    if (response.ok) {
      try {
        return await response.json();
      } catch {
        if (signal.aborted && attempt === 0) {
          await delay(250);
          continue;
        }
        throw new Error(
          signal.aborted
            ? "Ollama response timed out."
            : "Ollama returned an invalid response.",
        );
      }
    }

    // The status tells us what went wrong. Stop reading the error body we don't need.
    await response.body?.cancel().catch(() => {});
    if (attempt === 0 && transientStatuses.has(response.status)) {
      await delay(250);
      continue;
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "Ollama rejected authentication. Check the configured credentials.",
      );
    }
    if (response.status === 404) {
      throw new Error(
        "Ollama model listing is unavailable. Check the API base URL and gateway routing.",
      );
    }
    if (response.status >= 300 && response.status < 400) {
      throw new Error(
        "Ollama returned a redirect. Configure its final API URL.",
      );
    }
    throw new Error(`Ollama model listing returned HTTP ${response.status}.`);
  }
  throw new Error("Could not reach Ollama.");
}

/**
 * Check whether the configured model appears in the remote Ollama model list.
 *
 * @param config The connection settings and model name to look for. A name without
 * a tag such as `:latest` can also match that default version.
 * @returns A promise that finishes with no value when the model is found.
 * It rejects if the list is unavailable, invalid, or missing the model.
 */
export async function checkOllamaModel(config: OllamaConfig) {
  const result = modelList.safeParse(await getModelList(config));
  if (!result.success) throw new Error("Ollama returned an invalid response.");

  const defaultTag = config.model.includes(":")
    ? config.model
    : `${config.model}:latest`;
  if (
    !result.data.models.some(
      ({ name }) => name === config.model || name === defaultTag,
    )
  ) {
    throw new Error("The configured model is not listed by Ollama.");
  }
}

/**
 * Send a prompt to Ollama and wait for one complete text reply.
 *
 * @param config The server, model, authentication, and timeout settings.
 * @param instructions The rules for writing the summary.
 * @param input The article titles and body text to summarize.
 * @param format The JSON schema that tells Ollama how to structure its reply.
 * @returns The reply text. Rejects if Ollama fails or the reply is missing text.
 */
export async function requestSummary(
  config: OllamaConfig,
  instructions: string,
  input: string,
  format: object,
) {
  const headers = ollamaHeaders(config);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`${config.apiUrl}/chat`, {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(config.timeoutMs),
    redirect: "error",
    body: JSON.stringify({
      model: config.model,
      stream: false,
      format,
      think: false,
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: input },
      ],
    }),
  });
  if (!response.ok) throw new Error("Ollama could not generate a summary.");

  const reply = await response.json();
  const result = chatReply.parse(reply);
  return result.message.content;
}
