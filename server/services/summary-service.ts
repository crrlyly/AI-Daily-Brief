import { z } from 'zod';
import { fetchArticleBody } from '../clients/article-page-client.js';
import { requestSummary } from '../clients/ollama-client.js';
import type { RssArticle } from '../clients/rss-client.js';
import type { OllamaConfig } from '../config/env.js';
import { todaySummaryPrompt, weeklySummaryPrompt } from '../prompts/summary-prompt.js';
import { findArticlesNearDate, findArticlesNearDateRange } from '../repositories/article-repository.js';

const modelItems = z.object({
  items: z.array(z.object({
    id: z.number().int(),
    release: z.string().trim().min(1),
    availability: z.string().trim().min(1).nullable(),
    keyPoints: z.array(z.string().trim().min(1)).max(3),
    whyItMatters: z.string().trim().min(1).nullable(),
  })),
});
const summaryFormat = z.toJSONSchema(modelItems);
const weeklyOverview = z.object({
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1).nullable(),
});
const maxBodyChars = 12_000;
const sentenceSegmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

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
 * Read saved articles from Monday through today in the newsletter time zone.
 * @param timeZone The configured newsletter time zone, such as America/New_York.
 * @param date Optional YYYY-MM-DD day to treat as today, useful for testing past weeks.
 * @returns Matching articles, newest first. Undated articles are left out; nothing is generated.
 */
export async function getWeekArticles(timeZone: string, date?: string) {
  const localDate = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const today = date ?? localDate.format(new Date());
  const monday = new Date(`${today}T12:00:00Z`);
  // JavaScript counts Sunday as 0. This makes Monday the start of the week.
  const daysSinceMonday = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);
  const weekStart = monday.toISOString().slice(0, 10);
  const articles = await findArticlesNearDateRange(weekStart, today);

  return articles.filter((article) => {
    if (!article.publishedAt) return false;
    const publishedDate = localDate.format(new Date(article.publishedAt));
    return publishedDate >= weekStart && publishedDate <= today;
  });
}

/**
 * Select complete sentences for Ollama, keeping the beginning and end of long articles.
 * @param body The readable article text.
 * @returns Text for the model, limited to the existing beginning/end sections.
 */
function getSummaryText(body: string) {
  const sentences: string[] = [];
  for (const { index, segment } of sentenceSegmenter.segment(body)) {
    const isShortArticle = body.length <= maxBodyChars;
    const isBeginning = index + segment.length <= maxBodyChars - 2_000;
    const isEnding = index >= body.length - 2_000;
    if (isShortArticle || isBeginning || isEnding) {
      const sentence = segment.trim();
      if (sentence) sentences.push(sentence);
    }
  }
  return sentences.join('\n');
}

/**
 * Ask Ollama for one weekly overview using readable articles and their original links.
 * @param config The remote Ollama settings, including its model and timeout.
 * @param articles The week's saved articles, already selected for the newsletter time zone.
 * @returns A title, overview, and readable background-source links, or an explanation when no useful text exists.
 * Nothing is saved to MySQL.
 * @throws If Ollama fails or returns an invalid response.
 */
export async function summarizeWeekArticles(config: OllamaConfig, articles: RssArticle[]) {
  const input = [];
  const sources = [];
  for (const article of articles) {
    const body = article.body || await fetchArticleBody(article.url);
    const text = getSummaryText(body || '');
    if (!text) continue;
    input.push({ publisher: article.source, title: article.title, body: text });
    sources.push({ title: article.title, url: article.url, source: article.source });
  }
  if (input.length === 0) {
    return { title: 'This week in AI', summary: 'No article text was available to summarize this week.', sources: [] };
  }

  const format = z.toJSONSchema(weeklyOverview);
  const reply = await requestSummary(config, weeklySummaryPrompt, JSON.stringify(input), format);
  const parsedReply = JSON.parse(reply);
  const result = weeklyOverview.parse(parsedReply);
  if (!result.summary) {
    return { title: 'This week in AI', summary: 'No developer-relevant updates this week.', sources: [] };
  }
  return { title: result.title, summary: result.summary, sources };
}

/**
 * Read article text, ask Ollama for summaries, and attach the original source links.
 * @param config The remote Ollama settings.
 * @param articles The saved articles to summarize, in display order.
 * @param date Optional date used in the preview heading.
 * @returns The heading, combined summary, and sources with coverage labels, key points, and developer relevance.
 * Articles without readable text remain headline-only; readable articles skipped by Ollama are omitted.
 * @throws If Ollama fails, returns invalid data, or references an article not sent to it.
 */
export async function summarizeTodayArticles(config: OllamaConfig, articles: RssArticle[], date?: string) {
  const evidence = await Promise.all(articles.map(async (article) => {
    const body = article.body || await fetchArticleBody(article.url);
    const text = getSummaryText(body || '');
    return { article, text, summary: null as string | null, keyPoints: [] as string[], whyItMatters: null as string | null };
  }));

  const input = [];
  for (const [id, item] of evidence.entries()) {
    if (!item.text) continue;
    input.push({ id, publisher: item.article.source, title: item.article.title, body: item.text });
  }

  if (input.length > 0) {
    const reply = await requestSummary(config, todaySummaryPrompt, JSON.stringify(input), summaryFormat);
    const parsedReply = JSON.parse(reply);
    const result = modelItems.parse(parsedReply);
    for (const item of result.items) {
      const evidenceItem = evidence[item.id];
      if (!evidenceItem?.text) throw new Error('Ollama summarized an unknown article.');
      let summary = item.release;
      if (item.availability) summary += ` ${item.availability}`;
      evidenceItem.summary = summary;
      evidenceItem.keyPoints = item.keyPoints;
      evidenceItem.whyItMatters = item.whyItMatters;
    }
  }

  const sources = [];
  const paragraphs: string[] = [];
  const publishers = new Set<string>();
  for (const item of evidence) {
    // Readable articles need a model summary; missing text gets an honest headline-only label.
    if (item.text && !item.summary) continue;
    const { title, url, source } = item.article;
    const coverage = item.summary ? 'Article text' : 'Headline only';
    sources.push({ title, url, source, coverage, summary: item.summary, keyPoints: item.keyPoints, whyItMatters: item.whyItMatters });
    publishers.add(source);
    if (item.summary) paragraphs.push(item.summary);
  }

  const label = date ? `Preview for ${date}` : 'Today’s preview';
  let heading = label;
  if (publishers.size > 0) heading += ` · ${[...publishers].join(', ')}`;
  let summary = paragraphs.join('\n\n');
  if (!summary) {
    summary = date ? `No developer-relevant updates on ${date}` : 'No developer-relevant updates today';
    if (sources.length > 0 && input.length === 0) summary = 'No article text was available to summarize.';
  }
  return { heading, summary, sources };
}
