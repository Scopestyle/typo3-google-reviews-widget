#!/usr/bin/env node
/**
 * Google Reviews scraper (server-side only).
 *
 * Install hint:
 *   npm install playwright
 *   npx playwright install chromium
 *
 * Usage:
 *   node google-reviews-scraper.mjs --url="https://www.google.com/maps/place/..." --max-reviews=6 --output="/tmp/result.json"
 */

import fs from 'node:fs/promises';
import { chromium } from 'playwright';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...rest] = arg.replace(/^--/, '').split('=');
    return [key, rest.join('=')];
  })
);

const mapsUrl = args.url || '';
const maxReviews = Number.parseInt(args['max-reviews'] || '6', 10);
const output = args.output || '';

if (!mapsUrl || !output) {
  process.stderr.write('Missing required arguments: --url and --output\n');
  process.exit(1);
}

const safeMaxReviews = Math.max(1, Math.min(20, Number.isNaN(maxReviews) ? 6 : maxReviews));
const scrapeTarget = Math.min(60, Math.max(safeMaxReviews * 3, 12));

const extractIntegerFromText = (value) => {
  if (!value) {
    return 0;
  }

  const inParens = value.match(/\(([0-9][0-9.,\s]*)\)/);
  const explicitCount = value.match(/([0-9][0-9.,\s]*)\s*(reviews?|rezensionen)/i);
  const generic = value.match(/([0-9][0-9.,\s]*)/);
  const source = inParens?.[1] || explicitCount?.[1] || generic?.[1] || '';

  if (!source) {
    return 0;
  }

  const parsed = Number.parseInt(source.replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(parsed) ? parsed : 0;
};

const extractSummaryReviewCount = async (page) => {
  try {
    const labels = await page.$$eval(
      '.F7nice [role="img"][aria-label*="rezensionen" i], .F7nice [role="img"][aria-label*="reviews" i], [role="img"][aria-label*="rezensionen" i], [role="img"][aria-label*="reviews" i]',
      (nodes) => nodes
        .map((node) => (node.getAttribute('aria-label') || node.textContent || '').replace(/\u00A0/g, ' ').trim())
        .filter((label) => /reviews?|rezensionen/i.test(label))
    );

    for (const label of labels) {
      const count = extractIntegerFromText(label);
      if (count > 0) {
        return count;
      }
    }
  } catch {
    // Ignore extraction failures and continue with fallback logic.
  }

  return 0;
};

const extractSummaryRating = async (page) => {
  try {
    const labels = await page.$$eval(
      '.F7nice .ceNzKf[aria-label], .F7nice [role="img"][aria-label*="sterne" i], .F7nice [role="img"][aria-label*="stars" i], .ceNzKf[aria-label]',
      (nodes) => nodes
        .map((node) => (node.getAttribute('aria-label') || node.textContent || '').replace(/\u00A0/g, ' ').trim())
        .filter((label) => /stars?|sterne/i.test(label))
    );

    for (const label of labels) {
      const match = label.match(/([0-9]+(?:[.,][0-9]+)?)/);
      if (!match) {
        continue;
      }

      const parsed = Number.parseFloat(match[1].replace(',', '.'));
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 5) {
        return parsed;
      }
    }
  } catch {
    // Ignore extraction failures and continue with fallback logic.
  }

  return 0;
};

const dedupeReviews = (reviews) => {
  const seen = new Set();

  return reviews.filter((review) => {
    const reviewId = (review.reviewId || '').trim();
    const key = [
      reviewId,
      (review.reviewerName || '').trim().toLowerCase(),
      String(review.rating || 0),
      (review.date || '').trim().toLowerCase(),
      (review.text || '').trim().toLowerCase(),
    ].join('|');

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  locale: 'en-US',
  userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36',
});

let result = {
  businessName: '',
  rating: 0,
  totalReviews: 0,
  reviews: [],
};

try {
  const page = await context.newPage();
  await page.goto(mapsUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });

  await page.waitForTimeout(2000);

  const pageText = (await page.textContent('body')) || '';
  const isConsentPage = page.url().includes('consent.google')
    || /Before you continue to Google|Bevor Sie zu Google weitergehen/i.test(pageText);

  if (isConsentPage) {
    const consentButton = page.locator(
      'button:has-text("Accept all"), button:has-text("I agree"), button:has-text("Alle akzeptieren"), button:has-text("Ich stimme zu")'
    ).first();

    if (await consentButton.count()) {
      await consentButton.click({ timeout: 8000 });
      await page.waitForTimeout(1800);
    }

    if (!page.url().includes('/maps')) {
      await page.goto(mapsUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(1500);
    }
  }

  const businessName = (await page.locator('h1').first().textContent())?.trim() || '';
  const summaryRatingBeforeDialog = await extractSummaryRating(page);
  const summaryReviewCountBeforeDialog = await extractSummaryReviewCount(page);

  // Open reviews panel by clicking the reviews summary button (EN/DE variants).
  const reviewButtonSelectors = [
    'button[jsaction*="pane.rating.moreReviews"]',
    'button[jsaction="pane.wfvdle87"]',
    'button.M77dve[jsaction="pane.wfvdle87"]',
    'button.M77dve[aria-label*="Weitere Rezensionen" i]',
    'button[aria-label*="reviews" i]',
    'button[aria-label*="rezensionen" i]',
    'button:has-text("More reviews")',
    'button:has-text("Weitere Rezensionen")',
    'div[role="button"][aria-label*="reviews" i]',
    'div[role="button"][aria-label*="rezensionen" i]',
  ];

  let reviewsPanelOpened = false;
  let clickedReviewButtonLabel = '';
  for (const selector of reviewButtonSelectors) {
    const candidate = page.locator(selector).first();
    if (!(await candidate.count())) {
      continue;
    }

    try {
      clickedReviewButtonLabel = (await candidate.getAttribute('aria-label')) || clickedReviewButtonLabel;
      await candidate.click({ timeout: 4000 });
      await page.waitForTimeout(1400);
      reviewsPanelOpened = true;
      break;
    } catch {
      // Continue to the next selector fallback.
    }
  }

  if (!reviewsPanelOpened) {
    // Last resort: direct DOM click by aria-label text to catch dynamic button wrappers.
    await page.evaluate(() => {
      const candidates = Array.from(document.querySelectorAll('button, [role="button"]'));
      const target = candidates.find((node) => {
        const aria = node.getAttribute('aria-label') || '';
        const text = node.textContent || '';
        return /weitere rezensionen|more reviews|rezensionen|reviews/i.test(`${aria} ${text}`);
      });

      if (target instanceof HTMLElement) {
        target.click();
      }
    });
    await page.waitForTimeout(1400);
  }

  const reviewContainer = page.locator([
    'div[aria-label*="Reviews" i]',
    'div[aria-label*="Rezensionen" i]',
    'div.m6QErb[aria-label*="Reviews" i]',
    'div.m6QErb[aria-label*="Rezensionen" i]',
    'div.m6QErb[tabindex="0"]',
  ].join(', ')).first();

  if (await reviewContainer.count()) {
    for (let i = 0; i < 18; i += 1) {
      await reviewContainer.evaluate((node) => {
        node.scrollBy(0, node.scrollHeight);
      });
      await page.waitForTimeout(900);

      const loadedCards = await page.locator('div.jftiEf, div[data-review-id]').count();
      if (loadedCards >= scrapeTarget) {
        break;
      }
    }
  }

  const meta = await page.evaluate(() => {
    const extractNumber = (value) => {
      const match = value.match(/([0-9]+(?:[.,][0-9]+)?)/);
      return match ? Number.parseFloat(match[1].replace(',', '.')) : 0;
    };

    const extractInteger = (value) => {
      const match = value.match(/([0-9][0-9.,\s]*)/);
      return match ? Number.parseInt(match[1].replace(/[^0-9]/g, ''), 10) : 0;
    };

    const extractReviewCountFromLabel = (value) => {
      if (!value) {
        return 0;
      }

      const explicit = value.match(/([0-9][0-9.,\s]*)\s*(reviews?|rezensionen)/i);
      const inParens = value.match(/\(([0-9][0-9.,\s]*)\)/);
      const source = explicit?.[1] || inParens?.[1] || '';

      if (!source) {
        return 0;
      }

      const parsed = Number.parseInt(source.replace(/[^0-9]/g, ''), 10);
      return Number.isFinite(parsed) ? parsed : 0;
    };

    const strictRatingLabels = Array.from(document.querySelectorAll(
      '.F7nice .ceNzKf[aria-label], .F7nice [role="img"][aria-label*="sterne" i], .F7nice [role="img"][aria-label*="stars" i]'
    ))
      .map((node) => node.getAttribute('aria-label') || node.textContent || '')
      .map((label) => label.replace(/\u00A0/g, ' ').trim())
      .filter((label) => /stars?|sterne/i.test(label));

    const ratingLabels = Array.from(document.querySelectorAll('[role="img"][aria-label], .ceNzKf[aria-label]'))
      .map((node) => node.getAttribute('aria-label') || '')
      .filter((label) => /stars?|sterne/i.test(label));

    const strictCountLabels = Array.from(document.querySelectorAll(
      '.F7nice [role="img"][aria-label*="rezensionen" i], .F7nice [role="img"][aria-label*="reviews" i], [role="img"][aria-label*="rezensionen" i], [role="img"][aria-label*="reviews" i]'
    ))
      .map((node) => node.getAttribute('aria-label') || node.textContent || '')
      .map((label) => label.replace(/\u00A0/g, ' ').trim())
      .filter((label) => /reviews?|rezensionen/i.test(label));

    const countLabels = Array.from(document.querySelectorAll('[aria-label], button, span, a'))
      .map((node) => {
        const ariaLabel = node.getAttribute?.('aria-label') || '';
        const text = node.textContent || '';
        return `${ariaLabel} ${text}`.trim();
      })
      .filter((label) => /reviews?|rezensionen/i.test(label));

    const strictRating = strictRatingLabels.length > 0 ? extractNumber(strictRatingLabels[0]) : 0;
    const rating = strictRating > 0 ? strictRating : (ratingLabels.length > 0 ? extractNumber(ratingLabels[0]) : 0);
    const strictTotalReviews = strictCountLabels.find((label) => extractReviewCountFromLabel(label) > 0) || '';
    let totalReviews = strictTotalReviews ? extractReviewCountFromLabel(strictTotalReviews) : 0;

    if (totalReviews <= 0) {
      totalReviews = countLabels.length > 0 ? extractInteger(countLabels[0]) : 0;
    }

    return {
      rating,
      totalReviews,
    };
  });

  const reviews = await page.$$eval('div.jftiEf, div[data-review-id]', (cards) => {
    const normalizeUrl = (value) => {
      if (!value) {
        return '';
      }

      if (value.startsWith('//')) {
        return `https:${value}`;
      }

      if (value.startsWith('/')) {
        return `https://www.google.com${value}`;
      }

      return value;
    };

    const extractStyleUrl = (value) => {
      const match = value.match(/url\(["']?(.*?)["']?\)/i);
      return match ? match[1] : '';
    };

    const unique = (values) => Array.from(new Set(values.filter(Boolean)));

    const parseRating = (card) => {
      const labelCandidates = [
        card.querySelector('[role="img"][aria-label*="star" i], [role="img"][aria-label*="stern" i]')?.getAttribute('aria-label') || '',
        card.querySelector('[role="img"][aria-label]')?.getAttribute('aria-label') || '',
        card.querySelector('[aria-label*="5" i]')?.getAttribute('aria-label') || '',
      ];

      for (const label of labelCandidates) {
        const match = label.match(/([0-9]+(?:[.,][0-9]+)?)/);
        if (!match) {
          continue;
        }

        const value = Number.parseFloat(match[1].replace(',', '.'));
        if (Number.isFinite(value) && value >= 0 && value <= 5) {
          return Math.round(value);
        }
      }

      return 0;
    };

    const parseDate = (card) => {
      const candidates = [
        card.querySelector('.rsqaWe')?.textContent || '',
        card.querySelector('.xRkPPb')?.textContent || '',
        card.querySelector('.DU9Pgb')?.textContent || '',
      ];

      const dateLike = candidates.find((value) => /(vor\s+\d+|\d+\s*(years?|months?|weeks?|days?|hours?|minutes?)\s+ago|gestern|heute|yesterday|today)/i.test(value)) || candidates[0] || '';

      return dateLike
        .replace(/[\uE000-\uF8FF]/g, ' ')
        .replace(/[★☆⭐✩✪✫✬✭✮✯]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    return cards.map((card) => {
      const reviewId = card.getAttribute('data-review-id') || '';
      const name = card.querySelector('.d4r55, .TSUbDb, .WNxzHc span')?.textContent?.trim() || '';
      const text = card.querySelector('.wiI7pd, .MyEned, .MyEned > span')?.textContent?.trim() || '';
      const date = parseDate(card);
      const rating = parseRating(card);
      const imageUrls = unique(Array.from(card.querySelectorAll('img')).map((image) => normalizeUrl(image.currentSrc || image.src || image.getAttribute('data-src') || '')));
      const avatarUrl = imageUrls[0] || '';
      const photoUrls = unique([
        ...imageUrls.slice(1),
        ...Array.from(card.querySelectorAll('[style*="background-image"]')).map((node) => normalizeUrl(extractStyleUrl(node.getAttribute('style') || ''))),
      ]).filter((url) => url !== avatarUrl).slice(0, 4);

      return {
        reviewId,
        reviewerName: name,
        rating,
        text,
        date,
        avatarUrl,
        photos: photoUrls,
      };
    });
  });

  const dedupedReviews = dedupeReviews(reviews)
    .filter((review) => review.reviewerName || review.text || review.rating > 0);

  const labelCount = extractIntegerFromText(clickedReviewButtonLabel);
  const metaCount = Number.isFinite(meta.totalReviews) ? meta.totalReviews : 0;
  const plausibleMetaCount = metaCount > 0 && metaCount < 10000000 ? metaCount : 0;
  const resolvedTotalReviews = Math.max(summaryReviewCountBeforeDialog, plausibleMetaCount, labelCount, dedupedReviews.length);
  const resolvedRating = summaryRatingBeforeDialog > 0 ? summaryRatingBeforeDialog : (Number.isFinite(meta.rating) ? meta.rating : 0);

  result = {
    businessName,
    rating: resolvedRating,
    totalReviews: resolvedTotalReviews,
    reviews: dedupedReviews.slice(0, safeMaxReviews),
  };
} finally {
  await context.close();
  await browser.close();
}

await fs.writeFile(output, JSON.stringify(result), 'utf8');
