<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Service;

final class GoogleMapsUrlParser
{
    public function sanitizeAndValidate(string $url): ?string
    {
        $url = trim($url);
        if ($url === '') {
            return null;
        }

        if (!filter_var($url, FILTER_VALIDATE_URL)) {
            return null;
        }

        $parts = parse_url($url);
        if (!is_array($parts)) {
            return null;
        }

        $host = strtolower((string)($parts['host'] ?? ''));
        $isGoogleHost = str_contains($host, 'google.') || str_contains($host, 'goo.gl');
        if (!$isGoogleHost) {
            return null;
        }

        $path = (string)($parts['path'] ?? '');
        $query = (string)($parts['query'] ?? '');
        $isMapsLink = str_contains($path, '/maps') || str_contains($host, 'goo.gl');
        if (!$isMapsLink) {
            return null;
        }

        parse_str($query, $queryParams);
        $allowedQueryKeys = ['cid', 'q', 'query', 'ftid', 'entry', 'hl'];
        $filteredQuery = [];
        foreach ($allowedQueryKeys as $allowedKey) {
            if (isset($queryParams[$allowedKey]) && is_scalar($queryParams[$allowedKey])) {
                $filteredQuery[$allowedKey] = (string)$queryParams[$allowedKey];
            }
        }

        $scheme = (string)($parts['scheme'] ?? 'https');
        $normalizedUrl = $scheme . '://' . $host . $path;
        if ($filteredQuery !== []) {
            $normalizedUrl .= '?' . http_build_query($filteredQuery);
        }

        return $normalizedUrl;
    }
}
