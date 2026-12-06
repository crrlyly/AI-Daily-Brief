import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);
const text = z.string().trim().optional().transform((value) => value || undefined);

/**
 * Ask Node whether it recognizes a time zone.
 *
 * @param value The time zone to check, such as `America/New_York`.
 * @returns True if Node accepts it, or false otherwise.
 */
function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * Check whether an address fits the format required for the Ollama setting.
 *
 * @param value The address entered for `OLLAMA_BASE_URL`.
 * @returns True for a valid HTTP or HTTPS URL without a username, password,
 * query string, or fragment. Otherwise returns false.
 */
function isOllamaUrl(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) &&
      !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

const envSchema = z.object({
  APP_PORT: port.default(3000),
  NEWSLETTER_TIME_ZONE: z.string().trim().refine(isTimeZone).default('America/New_York'),
  MYSQL_HOST: z.string().trim().min(1).default('127.0.0.1'),
  MYSQL_PORT: port.default(3306),
  MYSQL_DATABASE: z.string().trim().min(1).default('ai_daily_brief'),
  MYSQL_USER: text,
  MYSQL_PASSWORD: z.string().optional(),
  OLLAMA_BASE_URL: text.refine((value) => !value || isOllamaUrl(value)),
  OLLAMA_MODEL: text,
  OLLAMA_AUTH_TOKEN: text.refine((value) => !value || /^[\x20-\x7e]+$/.test(value)),
  OLLAMA_AUTH_HEADER: text.refine((value) => !value || /^[!#$%&'*+.^_`|~\w-]+$/.test(value)),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().min(1).max(120000).default(15000),
}).superRefine((env, context) => {
  // Some settings only make sense together. For example, an Ollama address needs a model name.
  if (env.MYSQL_PASSWORD && !env.MYSQL_USER) {
    context.addIssue({ code: 'custom', path: ['MYSQL_USER'], message: 'Required with a password' });
  }
  if (env.OLLAMA_MODEL || env.OLLAMA_AUTH_TOKEN || env.OLLAMA_AUTH_HEADER) {
    if (!env.OLLAMA_BASE_URL) {
      context.addIssue({ code: 'custom', path: ['OLLAMA_BASE_URL'], message: 'Required for Ollama' });
    }
  }
  if (env.OLLAMA_BASE_URL && !env.OLLAMA_MODEL) {
    context.addIssue({ code: 'custom', path: ['OLLAMA_MODEL'], message: 'Required for Ollama' });
  }
  if (env.OLLAMA_AUTH_HEADER && !env.OLLAMA_AUTH_TOKEN) {
    context.addIssue({ code: 'custom', path: ['OLLAMA_AUTH_TOKEN'], message: 'Required with a custom header' });
  }
});

export interface OllamaConfig {
  apiUrl: string;
  model: string;
  authToken?: string;
  authHeader?: string;
  timeoutMs: number;
}

/**
 * Turn environment variables into settings the server can use.
 *
 * @param values Settings to read. Defaults to the environment of the running Node process.
 * @returns An object with the app port, newsletter time zone, and MySQL and Ollama settings.
 * Ollama settings are undefined until a server address and model are configured.
 * @throws An error that lists invalid setting names without printing their values.
 */
export function readConfig(values: NodeJS.ProcessEnv = process.env) {
  const parsed = envSchema.safeParse(values);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid environment configuration. Check ${fields.join(', ')}.`);
  }

  const env = parsed.data;
  let ollama: OllamaConfig | undefined;
  if (env.OLLAMA_BASE_URL && env.OLLAMA_MODEL) {
    // Accept the server address with or without /api so callers get one consistent base URL.
    const apiUrl = env.OLLAMA_BASE_URL.replace(/\/+$/, '');
    ollama = {
      apiUrl: apiUrl.endsWith('/api') ? apiUrl : `${apiUrl}/api`,
      model: env.OLLAMA_MODEL,
      authToken: env.OLLAMA_AUTH_TOKEN,
      authHeader: env.OLLAMA_AUTH_HEADER,
      timeoutMs: env.OLLAMA_TIMEOUT_MS,
    };
  }

  return {
    appPort: env.APP_PORT,
    newsletterTimeZone: env.NEWSLETTER_TIME_ZONE,
    mysql: {
      host: env.MYSQL_HOST,
      port: env.MYSQL_PORT,
      database: env.MYSQL_DATABASE,
      user: env.MYSQL_USER,
      password: env.MYSQL_PASSWORD,
    },
    ollama,
  };
}
