<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\ViewHelpers;

use TYPO3Fluid\Fluid\Core\ViewHelper\AbstractViewHelper;

/**
 * ViewHelper to convert Google Photos URLs to high-quality versions for lightbox.
 * 
 * Usage: {photo -> grw:googlePhotosHighQuality()}
 * Converts URLs like:
 * - https://lh3.googleusercontent.com/a/photo=s150 -> =s1000-c
 * - https://lh3.googleusercontent.com/a/photo=w200 -> =s1000-c  
 * - https://lh3.googleusercontent.com/a/photo -> =s1000-c
 */
final class GooglePhotosHighQualityViewHelper extends AbstractViewHelper
{
    protected $escapeChildren = false;
    protected $escapeOutput = false;

    public function initializeArguments(): void
    {
        $this->registerArgument('url', 'string', 'The Google Photos URL to convert', false);
        $this->registerArgument('size', 'string', 'The size parameter to use', false, 's1000-c');
    }

    public function render(): string
    {
        $url = $this->arguments['url'] ?? $this->renderChildren();
        $size = $this->arguments['size'] ?? 's1000-c';
        
        if (!is_string($url) || $url === '') {
            return '';
        }

        return $this->convertToHighQuality($url, $size);
    }

    private function convertToHighQuality(string $url, string $size): string 
    {
        // Only process Google Photos URLs
        if (!str_contains($url, 'googleusercontent.com') && !str_contains($url, 'google.com')) {
            return $url;
        }

        // Remove existing size parameters (=s150, =w200, etc.)
        $url = preg_replace('/=s\d+(-c)?/', '', $url);
        $url = preg_replace('/=w\d+(-c)?/', '', $url);
        $url = preg_replace('/=h\d+(-c)?/', '', $url);
        
        // Add the new size parameter
        return $url . '=' . $size;
    }
}