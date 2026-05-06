<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Service;

use TYPO3\CMS\Core\Cache\CacheManager;
use WCG\GoogleReviewsWidget\Service\Scraper\GoogleReviewsScraperInterface;

/**
 * Open-source and implementation summary:
 * - Primary strategy: Node + Playwright CLI scraper (public Google Maps page, no API key).
 * - Optional fallback strategy: HTTP/DOM extraction via Symfony DomCrawler and HttpClient.
 * - Alternative candidates reviewed before implementation:
 *   - gosom/google-maps-scraper (CLI, Playwright-powered, MIT)
 *   - symfony/panther (browser automation from PHP)
 *   - fabpot/goutte (deprecated; prefer Symfony BrowserKit/HttpClient stack)
 *
 * Best practices applied:
 * - Validate and normalize user URL input before scraping.
 * - Execute scraping server-side only.
 * - Cache by business URL to avoid scraping on every page load.
 * - Keep scraper adapters isolated so selector/endpoint changes are localized.
 * - Sanitize all output fields before rendering.
 */
final class GoogleReviewsProvider
{
    /**
     * @param iterable<GoogleReviewsScraperInterface> $scrapers
     */
    public function __construct(
        private readonly iterable $scrapers,
        private readonly CacheManager $cacheManager,
        private readonly GoogleMapsUrlParser $urlParser,
        private readonly LocalImageCache $localImageCache
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function getReviewsForMapsUrl(string $mapsUrl, int $maxReviews, int $cacheTtlHours, int $minRating = 1): array
    {
        $normalizedUrl = $this->urlParser->sanitizeAndValidate($mapsUrl);
        if ($normalizedUrl === null) {
            return [
                'isError' => true,
                'errorMessage' => 'Please provide a valid public Google Maps business URL.',
                'businessName' => '',
                'rating' => 0.0,
                'totalReviews' => 0,
                'reviews' => [],
            ];
        }

        $maxReviews = max(1, min(20, $maxReviews));
        $cacheTtlHours = max(1, min(24, $cacheTtlHours));
        $minRating = max(1, min(5, $minRating));
        $scrapeLimit = max($maxReviews * 5, 20);
        $scrapeLimit = min($scrapeLimit, 60);

        $cache = $this->cacheManager->getCache('google_reviews_widget');
        $cacheKey = 'reviews_' . sha1($normalizedUrl . '|' . $maxReviews . '|' . $minRating . '|imgcache-v2');

        $cached = $cache->get($cacheKey);
        if (is_array($cached)) {
            return $cached;
        }

        $scrapedResult = null;
        $source = 'none';

        foreach ($this->scrapers as $scraper) {
            if (!$scraper->supports($normalizedUrl)) {
                continue;
            }

            $scrapedResult = $scraper->scrape($normalizedUrl, $scrapeLimit);
            if (is_array($scrapedResult) && $scrapedResult !== []) {
                $source = $scraper::class;
                break;
            }
        }

        if (!is_array($scrapedResult)) {
            $fallback = [
                'isError' => true,
                'errorMessage' => 'Could not retrieve reviews right now. Please try again later.',
                'businessName' => '',
                'rating' => 0.0,
                'totalReviews' => 0,
                'reviews' => [],
            ];
            $cache->set($cacheKey, $fallback, ['google_reviews_widget'], 600);
            return $fallback;
        }

        $prepared = $this->sanitizeResult($scrapedResult, $source, $maxReviews, $minRating);

        $lifetime = $cacheTtlHours * 3600;
        $cache->set($cacheKey, $prepared, ['google_reviews_widget'], $lifetime);

        return $prepared;
    }

    /**
     * @param array<string, mixed> $result
     * @return array<string, mixed>
     */
    private function sanitizeResult(array $result, string $source, int $maxReviews, int $minRating): array
    {
        $businessName = $this->sanitizeText((string)($result['businessName'] ?? 'Google Business'));
        $rating = (float)($result['rating'] ?? 0.0);
        $rating = max(0.0, min(5.0, $rating));
        $totalReviews = max(0, (int)($result['totalReviews'] ?? 0));

        $reviews = [];
        $seenReviews = [];
        foreach ((array)($result['reviews'] ?? []) as $row) {
            if (!is_array($row)) {
                continue;
            }

            $review = [
                'reviewId' => $this->sanitizeText((string)($row['reviewId'] ?? '')),
                'reviewerName' => $this->sanitizeText((string)($row['reviewerName'] ?? 'Anonymous')),
                'rating' => max(0, min(5, (int)($row['rating'] ?? 0))),
                'text' => $this->sanitizeText((string)($row['text'] ?? '')),
                'date' => $this->sanitizeText((string)($row['date'] ?? '')),
                'avatarUrl' => $this->cacheImageUrl((string)($row['avatarUrl'] ?? '')),
                'photos' => $this->cachePhotoUrls((array)($row['photos'] ?? [])),
            ];

            if ($review['rating'] < $minRating) {
                continue;
            }

            $dedupeKey = '';
            if ($review['reviewId'] !== '') {
                $dedupeKey = 'id:' . mb_strtolower($review['reviewId']);
            } else {
                $dedupeKey = 'hash:' . sha1(implode('|', [
                    mb_strtolower($review['reviewerName']),
                    (string)$review['rating'],
                    mb_strtolower($review['date']),
                    mb_strtolower($review['text']),
                ]));
            }

            if (isset($seenReviews[$dedupeKey])) {
                continue;
            }

            $seenReviews[$dedupeKey] = true;
            $reviews[] = $review;

            if (count($reviews) >= $maxReviews) {
                break;
            }
        }

        return [
            'isError' => false,
            'errorMessage' => '',
            'businessName' => $businessName,
            'rating' => $rating,
            'totalReviews' => $totalReviews,
            'reviews' => $reviews,
            'source' => $source,
            'fetchedAt' => (new \DateTimeImmutable())->format(DATE_ATOM),
        ];
    }

    private function sanitizeText(string $value): string
    {
        $value = trim(strip_tags($value));
        $value = preg_replace('/\s+/u', ' ', $value) ?? '';

        return mb_substr($value, 0, 2000);
    }

    private function sanitizeUrl(string $value): string
    {
        $value = trim($value);

        if ($value === '') {
            return '';
        }

        if (str_starts_with($value, '/')) {
            return $value;
        }

        if (filter_var($value, FILTER_VALIDATE_URL) === false) {
            return '';
        }

        return $value;
    }

    private function cacheImageUrl(string $url): string
    {
        $sanitizedUrl = $this->sanitizeUrl($url);
        if ($sanitizedUrl === '') {
            return '';
        }

        $cachedUrl = $this->localImageCache->cacheExternalImage($sanitizedUrl);
        return $this->sanitizeUrl($cachedUrl);
    }

    /**
     * @param array<int, mixed> $photoUrls
     * @return array<int, string>
     */
    private function cachePhotoUrls(array $photoUrls): array
    {
        $cached = [];

        foreach ($photoUrls as $photoUrl) {
            if (!is_string($photoUrl)) {
                continue;
            }

            $localUrl = $this->cacheImageUrl($photoUrl);
            if ($localUrl === '' || in_array($localUrl, $cached, true)) {
                continue;
            }

            $cached[] = $localUrl;

            if (count($cached) >= 4) {
                break;
            }
        }

        return $cached;
    }

}
