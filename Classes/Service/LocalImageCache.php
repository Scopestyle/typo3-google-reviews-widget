<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Service;

use Symfony\Component\HttpClient\HttpClient;
use TYPO3\CMS\Core\Core\Environment;

final class LocalImageCache
{
    private const BASE_DIR = 'fileadmin/google-reviews-widget-images';

    public function cacheExternalImage(string $url): string
    {
        $url = trim($url);
        if ($url === '') {
            return '';
        }

        if (str_starts_with($url, '/')) {
            return $url;
        }

        if (!preg_match('#^https?://#i', $url)) {
            return '';
        }

        $hash = sha1($url);
        $relativeDir = self::BASE_DIR . '/' . substr($hash, 0, 2);
        $absoluteDir = Environment::getPublicPath() . '/' . $relativeDir;

        if (!is_dir($absoluteDir) && !@mkdir($absoluteDir, 0775, true) && !is_dir($absoluteDir)) {
            return '';
        }

        $existing = glob($absoluteDir . '/' . $hash . '.*') ?: [];
        if ($existing !== []) {
            $filename = basename((string)$existing[0]);
            return '/' . $relativeDir . '/' . $filename;
        }

        try {
            $response = HttpClient::create([
                'timeout' => 15,
                'max_redirects' => 5,
            ])->request('GET', $url, [
                'headers' => [
                    'User-Agent' => 'Mozilla/5.0 (compatible; GoogleReviewsWidget/1.0)',
                    'Accept' => 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
                ],
            ]);

            if ($response->getStatusCode() >= 400) {
                return '';
            }

            $body = $response->getContent();
            if ($body === '') {
                return '';
            }

            if (strlen($body) > 4_000_000) {
                return '';
            }

            $contentType = strtolower(trim(explode(';', $response->getHeaders(false)['content-type'][0] ?? 'image/jpeg')[0]));
            $extension = $this->resolveExtension($url, $contentType);
            $filename = $hash . '.' . $extension;
            $absoluteFile = $absoluteDir . '/' . $filename;

            if (@file_put_contents($absoluteFile, $body, LOCK_EX) === false) {
                return '';
            }

            return '/' . $relativeDir . '/' . $filename;
        } catch (\Throwable) {
            return '';
        }
    }

    private function resolveExtension(string $url, string $contentType): string
    {
        $byContentType = [
            'image/jpeg' => 'jpg',
            'image/jpg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/gif' => 'gif',
            'image/avif' => 'avif',
        ];

        if (isset($byContentType[$contentType])) {
            return $byContentType[$contentType];
        }

        $path = (string)parse_url($url, PHP_URL_PATH);
        $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));

        if (in_array($extension, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'], true)) {
            return $extension === 'jpeg' ? 'jpg' : $extension;
        }

        return 'jpg';
    }
}
