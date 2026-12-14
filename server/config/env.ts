export interface OllamaConfig {
  apiUrl: string;
  model: string;
  authToken?: string;
  authHeader?: string;
  timeoutMs: number;
}

/**
 * Read settings from environment variables, using defaults where none are set.
 *
 * @param env The settings to read. Defaults to the running process's environment.
 * @returns The app port, newsletter time zone, and MySQL and Ollama settings.
 * Ollama is undefined until both a server address and a model are set.
 */
export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const ollamaUrl = env.OLLAMA_BASE_URL?.replace(/\/+$/, '');
  const ollama: OllamaConfig | undefined = ollamaUrl && env.OLLAMA_MODEL
    ? {
        apiUrl: ollamaUrl.endsWith('/api') ? ollamaUrl : `${ollamaUrl}/api`,
        model: env.OLLAMA_MODEL,
        authToken: env.OLLAMA_AUTH_TOKEN || undefined,
        authHeader: env.OLLAMA_AUTH_HEADER || undefined,
        timeoutMs: Number(env.OLLAMA_TIMEOUT_MS) || 15000,
      }
    : undefined;

  return {
    appPort: Number(env.APP_PORT) || 3000,
    newsletterTimeZone: env.NEWSLETTER_TIME_ZONE || 'America/New_York',
    mysql: {
      host: env.MYSQL_HOST || '127.0.0.1',
      port: Number(env.MYSQL_PORT) || 3306,
      database: env.MYSQL_DATABASE || 'ai_daily_brief',
      user: env.MYSQL_USER || undefined,
      password: env.MYSQL_PASSWORD,
    },
    ollama,
  };
}
