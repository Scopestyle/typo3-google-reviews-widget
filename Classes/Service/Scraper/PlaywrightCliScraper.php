<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Service\Scraper;

use Symfony\Component\Process\Process;
use TYPO3\CMS\Core\Configuration\ExtensionConfiguration;
use TYPO3\CMS\Core\Utility\ExtensionManagementUtility;

final class PlaywrightCliScraper implements GoogleReviewsScraperInterface
{
    public function __construct(
        private readonly ExtensionConfiguration $extensionConfiguration
    ) {
    }

    public function supports(string $mapsUrl): bool
    {
        return str_contains($mapsUrl, 'google.');
    }

    /**
     * Executes a local Node/Playwright script server-side.
     *
     * @return array<string, mixed>|null
     */
    public function scrape(string $mapsUrl, int $maxReviews): ?array
    {
        $configuration = $this->getConfiguration();
        if (!$configuration['allowCliExecution']) {
            return null;
        }

        $outputFile = tempnam(sys_get_temp_dir(), 'grw_');
        if ($outputFile === false) {
            return null;
        }

        $command = [
            $configuration['nodeBinary'],
            $configuration['scriptPath'],
            '--url=' . $mapsUrl,
            '--max-reviews=' . (string)$maxReviews,
            '--output=' . $outputFile,
        ];

        try {
            $process = new Process($command);
            $process->setTimeout($configuration['commandTimeout']);
            $process->run();

            if (!$process->isSuccessful()) {
                return null;
            }

            if (!is_file($outputFile)) {
                return null;
            }

            $raw = file_get_contents($outputFile);
            if (!is_string($raw) || $raw === '') {
                return null;
            }

            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
            return is_array($decoded) ? $decoded : null;
        } catch (\Throwable) {
            return null;
        } finally {
            @unlink($outputFile);
        }
    }

    /**
     * @return array{allowCliExecution: bool, nodeBinary: string, scriptPath: string, commandTimeout: int}
     */
    private function getConfiguration(): array
    {
        $extensionConfig = $this->extensionConfiguration->get('google_reviews_widget');

        $defaultScript = ExtensionManagementUtility::extPath('google_reviews_widget')
            . 'Resources/Private/Node/google-reviews-scraper.mjs';

        $scriptPath = trim((string)($extensionConfig['playwrightScriptPath'] ?? ''));
        if ($scriptPath === '') {
            $scriptPath = $defaultScript;
        }

        return [
            'allowCliExecution' => (bool)($extensionConfig['allowCliExecution'] ?? true),
            'nodeBinary' => (string)($extensionConfig['nodeBinary'] ?? 'node'),
            'scriptPath' => $scriptPath,
            'commandTimeout' => max(5, (int)($extensionConfig['commandTimeout'] ?? 40)),
        ];
    }
}
