<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Service\Scraper;

use Symfony\Component\DomCrawler\Crawler;
use Symfony\Component\HttpClient\HttpClient;

final class HttpFallbackScraper implements GoogleReviewsScraperInterface
{
    public function supports(string $mapsUrl): bool
    {
        return str_contains($mapsUrl, 'google.');
    }

    /**
     * Lightweight fallback extractor for cases where CLI scraping is unavailable.
     * It relies on structured data if present in HTML.
     *
     * @return array<string, mixed>|null
     */
    public function scrape(string $mapsUrl, int $maxReviews): ?array
    {
        try {
            $httpClient = HttpClient::create([
                'timeout' => 20,
                'max_redirects' => 5,
            ]);

            $response = $httpClient->request('GET', $mapsUrl, [
                'headers' => [
                    'User-Agent' => 'Mozilla/5.0 (compatible; GoogleReviewsWidget/1.0; +https://example.invalid)',
                    'Accept-Language' => 'en-US,en;q=0.9',
                ],
            ]);

            $html = $response->getContent();
            $crawler = new Crawler($html);

            $aggregate = [
                'businessName' => '',
                'rating' => 0.0,
                'totalReviews' => 0,
                'reviews' => [],
            ];

            $crawler->filter('script[type="application/ld+json"]')->each(function (Crawler $node) use (&$aggregate, $maxReviews): void {
                $raw = trim($node->text(''));
                if ($raw === '') {
                    return;
                }

                $decoded = json_decode($raw, true);
                if (!is_array($decoded)) {
                    return;
                }

                $this->mergeJsonLdData($decoded, $aggregate, $maxReviews);
            });

            if ($aggregate['businessName'] === '' && $aggregate['totalReviews'] === 0 && $aggregate['reviews'] === []) {
                return null;
            }

            return $aggregate;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @param array<string, mixed> $decoded
     * @param array<string, mixed> $aggregate
     */
    private function mergeJsonLdData(array $decoded, array &$aggregate, int $maxReviews): void
    {
        $candidates = isset($decoded[0]) && is_array($decoded[0]) ? $decoded : [$decoded];

        foreach ($candidates as $item) {
            if (!is_array($item)) {
                continue;
            }

            if (($aggregate['businessName'] ?? '') === '' && is_string($item['name'] ?? null)) {
                $aggregate['businessName'] = $item['name'];
            }

            if (is_array($item['aggregateRating'] ?? null)) {
                $aggregateRating = $item['aggregateRating'];
                $aggregate['rating'] = (float)($aggregateRating['ratingValue'] ?? $aggregate['rating']);
                $aggregate['totalReviews'] = (int)($aggregateRating['reviewCount'] ?? $aggregate['totalReviews']);
            }

            if (!isset($item['review'])) {
                continue;
            }

            $reviews = is_array($item['review']) && isset($item['review'][0]) ? $item['review'] : [$item['review']];
            foreach ($reviews as $review) {
                if (!is_array($review)) {
                    continue;
                }

                $author = '';
                if (is_array($review['author'] ?? null)) {
                    $author = (string)($review['author']['name'] ?? '');
                } elseif (is_string($review['author'] ?? null)) {
                    $author = (string)$review['author'];
                }

                $aggregate['reviews'][] = [
                    'reviewerName' => $author,
                    'rating' => (int)($review['reviewRating']['ratingValue'] ?? 0),
                    'text' => (string)($review['reviewBody'] ?? ''),
                    'date' => (string)($review['datePublished'] ?? ''),
                ];

                if (count((array)$aggregate['reviews']) >= $maxReviews) {
                    break;
                }
            }
        }
    }
}
