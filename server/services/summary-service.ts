import { z } from 'zod';
import { fetchArticleBody } from '../clients/article-page-client.js';
import { requestSummary } from '../clients/ollama-client.js';
import type { RssArticle } from '../clients/rss-client.js';
import type { OllamaConfig } from '../config/env.js';
import { todaySummaryPrompt } from '../prompts/summary-prompt.js';
import { findArticlesNearDate } from '../repositories/article-repository.js';

const modelItems = z.object({
  items: z.array(z.object({
    id: z.number().int(),
    release: z.string().trim().min(1),
    availability: z.string().trim().min(1).nullable(),
  })),
});
const summaryFormat = z.toJSONSchema(modelItems);
const maxBodyChars = 12_000;
const sentenceSegmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

/**
 * Check whether a summary repeats twelve consecutive words from its article.
 *
 * @param summary The text returned by Ollama.
 * @param body The original article text.
 * @returns The first matching phrase from the summary, or null. Matching ignores
 * capitalization and punctuation, while the returned phrase preserves the original wording.
 */
export function findCopiedPassage(summary: string, body: string) {
  const words = Array.from(summary.matchAll(/[\p{L}\p{N}]+/gu));
  const summaryWords = words.map(([word]) => word.toLowerCase());
  const articleWords = body.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const articleText = ` ${articleWords.join(' ')} `;
  for (let index = 0; index <= summaryWords.length - 12; index++) {
    const passage = summaryWords.slice(index, index + 12).join(' ');
    if (articleText.includes(` ${passage} `)) {
      const first = words[index];
      const last = words[index + 11];
      return summary.slice(first.index, last.index + last[0].length);
    }
  }
  return null;
}

/**
 * Find saved articles published on the current calendar day in the newsletter time zone.
 *
 * @param timeZone The newsletter time zone, such as America/New_York.
 * @param date The newsletter date.
 * @returns The matching articles. Articles without a publication date are left out.
 */
export async function getTodayArticles(timeZone: string, date?: string) {
  const now = new Date();
  const utcDate = now.toISOString().slice(0, 10);
  const articles = await findArticlesNearDate(date ? date : utcDate);

  // A local day can span two UTC dates. Compare dates in the newsletter time zone.
  const localDate = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const today = date ?? localDate.format(now);
  return articles.filter((article) => article.publishedAt && localDate.format(new Date(article.publishedAt)) === today);
}

/**
 * Use feed bodies or reviewed pages to write a preview with the original links.
 *
 * @param config The settings for the remote Ollama server.
 * @param articles The saved articles to summarize.
 * @param date Optional date to display in the preview heading.
 * @returns A heading, a short summary, and links labeled by what the app could read.
 */
export async function summarizeTodayArticles(config: OllamaConfig, articles: RssArticle[], date?: string) {
  const evidence = await Promise.all(articles.map(async (article, id) => {
    const body = article.body || await fetchArticleBody(article.url);
    return { id, title: article.title, publisher: article.source, body };
  }));

  const input = evidence.flatMap(({ id, title, publisher, body }) => {
    if (!body) return [];
    // Keep the end too, since launch and availability details often appear there.
    const sentences = Array.from(sentenceSegmenter.segment(body))
      .filter(({ index, segment }) => body.length <= maxBodyChars || index + segment.length <= maxBodyChars - 2_000 || index >= body.length - 2_000)
      .map(({ segment }) => segment.trim()).filter(Boolean);
    if (sentences.length === 0) return [];
    return [{ id, publisher, title, body: sentences.join('\n') }];
  });

  const summaries = new Map<number, string | null>();
  if (input.length > 0) {
    // A readable article is skipped unless Ollama returns a summary for it.
    for (const { id } of input) summaries.set(id, null);
    const reply = await requestSummary(config, todaySummaryPrompt, JSON.stringify(input), summaryFormat);
    const { items } = modelItems.parse(JSON.parse(reply));
    for (const { id, release, availability } of items) {
      if (!summaries.has(id)) throw new Error('Ollama summarized an unknown article.');
      const summary = availability ? `${release} ${availability}` : release;
      const article = evidence[id];
      const copiedPhrase = findCopiedPassage(summary, article.body ?? '');
      if (copiedPhrase) {
        console.warn(`Ollama summary contains copied text. Article: ${JSON.stringify(article.title)}. Copied phrase: ${JSON.stringify(copiedPhrase)}`);
      }
      summaries.set(id, summary);
    }
  }

  const sources = articles.flatMap(({ title, url, source }, id) => {
    const summary = summaries.get(id);
    if (summary === null) return [];
    const coverage = summary ? 'Article text' : 'Headline only';
    return [{ title, url, source, coverage, summary: summary ?? null }];
  });
  
  const publishers = [...new Set(sources.map(({ source }) => source))].join(', ');
  const label = date ? `Preview for ${date}` : 'Today’s preview';
  const heading = publishers ? `${label} · ${publishers}` : label;
  const text = sources.flatMap(({ summary }) => summary ? [summary] : []).join('\n\n');
  const emptyMessage = sources.length > 0 && input.length === 0
    ? 'No article text was available to summarize.'
    : date ? `No developer-relevant updates on ${date}` : 'No developer-relevant updates today';
  return { heading, summary: text || emptyMessage, sources };
}
