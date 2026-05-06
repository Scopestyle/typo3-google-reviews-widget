<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\Controller;

use Psr\Http\Message\ResponseInterface;
use TYPO3\CMS\Core\Utility\GeneralUtility;
use TYPO3\CMS\Extbase\Mvc\Controller\ActionController;
use WCG\GoogleReviewsWidget\Service\GoogleReviewsProvider;

final class ReviewsController extends ActionController
{
    public function __construct(
        private readonly GoogleReviewsProvider $reviewsProvider
    ) {
    }

    public function listAction(): ResponseInterface
    {
        $mapsUrl = (string)($this->settings['mapsUrl'] ?? '');
        $maxReviews = (int)($this->settings['maxReviews'] ?? 6);
        $cacheTtlHours = (int)($this->settings['cacheTtlHours'] ?? 6);
        $minRating = (int)($this->settings['minRating'] ?? 1);
        $hidePhotos = (bool)($this->settings['hidePhotos'] ?? false);
        $layout = $this->resolveLayout((string)($this->settings['layout'] ?? 'default'));

        $widgetData = $this->reviewsProvider->getReviewsForMapsUrl($mapsUrl, $maxReviews, $cacheTtlHours, $minRating);
        $widgetData['ratingStarStates'] = $this->buildStarStates((float)($widgetData['rating'] ?? 0.0));

        foreach ((array)($widgetData['reviews'] ?? []) as $index => $review) {
            if (!is_array($review)) {
                continue;
            }

            $widgetData['reviews'][$index]['ratingStarStates'] = $this->buildStarStates((float)($review['rating'] ?? 0.0));
        }

        $this->view->assignMultiple([
            'widget' => $widgetData,
            'settings' => $this->settings,
            'hidePhotos' => $hidePhotos,
            'carouselId' => ($layout === 'carousel' || $layout === 'simple-carousel' || $layout === 'slider' || $layout === 'sidebar') ? ('grw-carousel-' . substr(md5($mapsUrl . serialize($widgetData['reviews'] ?? [])), 0, 12)) : '',
            'inlineCss' => $this->loadInlineCss($layout, $hidePhotos),
            'inlineJs' => $this->loadInlineJavaScript($layout, $hidePhotos),
        ]);

        return $this->htmlResponse();
    }

    /**
     * @return array<int, string>
     */
    private function buildStarStates(float $rating): array
    {
        $rating = max(0.0, min(5.0, $rating));
        $ratingTenths = (int)round($rating * 10);
        $states = [];

        for ($index = 1; $index <= 5; $index++) {
            $differenceTenths = $ratingTenths - (($index - 1) * 10);

            if ($differenceTenths >= 8) {
                $states[] = 'full';
                continue;
            }

            if ($differenceTenths >= 3) {
                $states[] = 'half';
                continue;
            }

            $states[] = 'empty';
        }

        return $states;
    }

    private function resolveLayout(string $layout): string
    {
        $layout = strtolower(trim($layout));

        return match ($layout) {
            'badge', 'floating-badge', 'carousel', 'simple-carousel', 'slider', 'review-wall', 'sidebar' => $layout,
            default => 'default',
        };
    }

    private function loadInlineCss(string $layout, bool $hidePhotos = false): string
    {
        // Use carousel CSS for simple-carousel and slider as well
        $cssLayout = ($layout === 'simple-carousel' || $layout === 'slider') ? 'carousel' : $layout;
        
        // Use badge CSS for floating-badge as well
        if ($layout === 'floating-badge') {
            $cssLayout = 'badge';
        }
        
        // Use wall CSS for review-wall layout
        if ($layout === 'review-wall') {
            $cssLayout = 'wall';
        }
        
        // Use carousel as base for sidebar layout
        if ($layout === 'sidebar') {
            $cssLayout = 'carousel';
        }
        
        $files = [
            'EXT:google_reviews_widget/Resources/Public/Css/Base.css',
            'EXT:google_reviews_widget/Resources/Public/Css/' . ucfirst($cssLayout) . '.css',
        ];
        
        // Add specific CSS files for certain layouts
        if ($layout === 'slider') {
            $files[] = 'EXT:google_reviews_widget/Resources/Public/Css/Slider.css';
        }
        
        if ($layout === 'sidebar') {
            $files[] = 'EXT:google_reviews_widget/Resources/Public/Css/Sidebar.css';
        }
        
        if ($layout === 'floating-badge') {
            $files[] = 'EXT:google_reviews_widget/Resources/Public/Css/FloatingBadge.css';
        }
        
        // Add lightbox CSS if photos are enabled
        if (!$hidePhotos) {
            $files[] = 'EXT:google_reviews_widget/Resources/Public/Css/Lightbox.css';
        }
        
        $chunks = [];

        foreach ($files as $file) {
            $absolutePath = GeneralUtility::getFileAbsFileName($file);

            if (!is_file($absolutePath) || !is_readable($absolutePath)) {
                continue;
            }

            $chunks[] = trim((string)file_get_contents($absolutePath));
        }

        return implode("\n\n", array_filter($chunks));
    }

    private function loadInlineJavaScript(string $layout, bool $hidePhotos = false): string
    {
        $chunks = [];

        // Load carousel JavaScript for carousel-based layouts
        if ($layout === 'carousel' || $layout === 'simple-carousel' || $layout === 'slider' || $layout === 'sidebar') {
            $carouselPath = GeneralUtility::getFileAbsFileName('EXT:google_reviews_widget/Resources/Public/JavaScript/Carousel.js');
            if (is_file($carouselPath) && is_readable($carouselPath)) {
                $chunks[] = trim((string)file_get_contents($carouselPath));
            }
        }

        // Load masonry JavaScript for wall layout
        if ($layout === 'review-wall') {
            $masonryPath = GeneralUtility::getFileAbsFileName('EXT:google_reviews_widget/Resources/Public/JavaScript/Masonry.js');
            if (is_file($masonryPath) && is_readable($masonryPath)) {
                $chunks[] = trim((string)file_get_contents($masonryPath));
            }
        }

        // Load lightbox JavaScript if photos are enabled
        if (!$hidePhotos) {
            $lightboxPath = GeneralUtility::getFileAbsFileName('EXT:google_reviews_widget/Resources/Public/JavaScript/Lightbox.js');
            if (is_file($lightboxPath) && is_readable($lightboxPath)) {
                $chunks[] = trim((string)file_get_contents($lightboxPath));
            }
        }

        return implode("\n\n", array_filter($chunks));
    }
}
