import './helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../server/config/database.js';
import { saveArticle } from '../server/repositories/article-repository.js';
import { openSourceTestDatabase } from './helpers/source-database.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const articleUrl = `https://example.test/articles/${randomUUID()}`;
const linkWithSection = articleUrl + '#release-notes';
let database: Pool;

before(async () => {
  if (testDatabase) database = await openSourceTestDatabase(testDatabase);
});

after(async () => {
  if (!database) return;
  try {
    await database.execute('DELETE FROM articles WHERE url IN (?, ?)', [articleUrl, linkWithSection]);
  } finally {
    await db.end();
  }
});

test('saving the same RSS article twice keeps one row and fills in a missing feed body', { skip: !testDatabase }, async () => {
  const article = {
    title: 'Example release',
    url: linkWithSection,
    source: 'Example Publisher',
    publishedAt: '2026-12-09T14:00:00.123Z',
    excerpt: 'A short feed excerpt.',
  };

  const firstSave = await saveArticle(article);
  const body = 'The full release notes describe a new streaming API.';
  const secondSave = await saveArticle({ ...article, body });

  assert.equal(firstSave, true);
  assert.equal(secondSave, false);

  const [rows] = await database.execute<RowDataPacket[]>(
    `SELECT title, url, source, CAST(published_at AS CHAR) AS publishedAt, excerpt, body
     FROM articles WHERE url IN (?, ?)`,
    [articleUrl, linkWithSection],
  );
  assert.equal(rows.length, 1);

  const savedArticle = rows[0];
  assert.equal(savedArticle.title, article.title);
  assert.equal(savedArticle.url, articleUrl);
  assert.equal(savedArticle.source, article.source);
  assert.equal(savedArticle.publishedAt, '2026-12-09 14:00:00.123');
  assert.equal(savedArticle.excerpt, article.excerpt);
  assert.equal(savedArticle.body, body);
});
