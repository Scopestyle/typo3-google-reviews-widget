<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Backend\Preview;

use TYPO3\CMS\Backend\Preview\StandardContentPreviewRenderer;
use TYPO3\CMS\Backend\View\BackendLayout\Grid\GridColumnItem;
use TYPO3\CMS\Core\Utility\GeneralUtility;
use TYPO3\CMS\Fluid\View\StandaloneView;

final class GoogleReviewsPreviewRenderer extends StandardContentPreviewRenderer
{
    public function renderPageModulePreviewHeader(GridColumnItem $item): string
    {
        $record = $item->getRecord();
        $header = trim((string)($record['header'] ?? ''));

        if ($header === '') {
            $header = 'Google Reviews Widget';
        }

        return '<span class="text-body-secondary">Google Reviews Widget</span><div>' . htmlspecialchars($header) . '</div>';
    }

    public function renderPageModulePreviewContent(GridColumnItem $item): string
    {
        $record = $item->getRecord();
        $settings = $this->extractFlexFormSettings((string)($record['pi_flexform'] ?? ''));

        $mapsUrl = $settings['settings.mapsUrl'] ?? '';
        $layout = $settings['settings.layout'] ?? 'badge';
        $colorMode = $settings['settings.colorMode'] ?? 'light';
        $maxReviews = $settings['settings.maxReviews'] ?? '6';

        $view = GeneralUtility::makeInstance(StandaloneView::class);
        $view->setTemplatePathAndFilename(
            GeneralUtility::getFileAbsFileName('EXT:google_reviews_widget/Resources/Private/Templates/BackendPreview/GoogleReviewsWidget.html')
        );
        $view->assignMultiple([
            'layout' => $layout,
            'layoutLabel' => $this->humanizeValue($layout),
            'colorMode' => $colorMode,
            'colorModeLabel' => $this->humanizeValue($colorMode),
            'previewBoxClass' => $colorMode === 'dark' ? 'bg-dark text-white border-dark' : 'bg-body border-secondary-subtle',
            'previewMutedClass' => $colorMode === 'dark' ? 'text-white-50' : 'text-body-secondary',
            'statusBadgeClass' => $mapsUrl !== '' ? 'badge-success' : 'badge-danger',
            'maxReviews' => $maxReviews,
            'mapsUrl' => $mapsUrl !== '' ? $this->shorten($mapsUrl, 90) : '',
            'hasMapsUrl' => $mapsUrl !== '',
            'exampleRating' => '4,3',
            'exampleReviewCount' => '43',
        ]);

        return $view->render();
    }

    /**
     * @return array<string, string>
     */
    private function extractFlexFormSettings(string $xml): array
    {
        if ($xml === '') {
            return [];
        }

        $array = GeneralUtility::xml2array($xml);
        if (!is_array($array)) {
            return [];
        }

        $result = [];
        $fields = $array['data']['sDEF']['lDEF'] ?? [];
        if (!is_array($fields)) {
            return [];
        }

        foreach ($fields as $key => $valueConfiguration) {
            if (!is_array($valueConfiguration)) {
                continue;
            }

            $value = $valueConfiguration['vDEF'] ?? null;
            if (is_scalar($value)) {
                $result[(string)$key] = (string)$value;
            }
        }

        return $result;
    }

    private function shorten(string $value, int $maxLength): string
    {
        $value = trim($value);
        if (mb_strlen($value) <= $maxLength) {
            return $value;
        }

        return mb_substr($value, 0, $maxLength - 1) . '…';
    }

    private function humanizeValue(string $value): string
    {
        $value = str_replace(['-', '_'], ' ', trim($value));
        return ucwords($value);
    }
}
