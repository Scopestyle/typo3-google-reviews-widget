<?php

declare(strict_types=1);

namespace WCG\GoogleReviewsWidget\ViewHelpers;

use TYPO3Fluid\Fluid\Core\ViewHelper\AbstractViewHelper;

/**
 * ViewHelper to convert "Mehr" and "More" text at end of reviews to links.
 * 
 * Usage: {review.text -> grw:linkMoreText(url: settings.mapsUrl)}
 */
final class LinkMoreTextViewHelper extends AbstractViewHelper
{
    protected $escapeChildren = false;
    protected $escapeOutput = false;

    public function initializeArguments(): void
    {
        $this->registerArgument('text', 'string', 'The review text to process', false);
        $this->registerArgument('url', 'string', 'The Google Maps URL to link to', true);
    }

    public function render(): string
    {
        $text = $this->arguments['text'] ?? $this->renderChildren();
        $url = $this->arguments['url'] ?? '';
        
        if (!is_string($text) || $text === '' || $url === '') {
            return (string)$text;
        }

        return $this->convertMoreTextToLinks($text, $url);
    }

    private function convertMoreTextToLinks(string $text, string $url): string 
    {
        $linkTemplate = '<a href="%s" target="_blank" rel="noopener noreferrer nofollow" class="grw-review-text-link">%s</a>';
        
        // Replace " Mehr" at the end of text (German)
        $text = preg_replace(
            '/\s+Mehr\s*$/i',
            ' ' . sprintf($linkTemplate, htmlspecialchars($url, ENT_QUOTES), 'Mehr'),
            $text
        );
        
        // Replace " More" at the end of text (English)
        $text = preg_replace(
            '/\s+More\s*$/i',
            ' ' . sprintf($linkTemplate, htmlspecialchars($url, ENT_QUOTES), 'More'),
            $text
        );
        
        return $text;
    }
}