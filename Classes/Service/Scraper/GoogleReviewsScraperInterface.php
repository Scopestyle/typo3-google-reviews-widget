<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Service\Scraper;

interface GoogleReviewsScraperInterface
{
    public function supports(string $mapsUrl): bool;

    /**
     * @return array<string, mixed>|null
     */
    public function scrape(string $mapsUrl, int $maxReviews): ?array;
}
