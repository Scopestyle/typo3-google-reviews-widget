<?php

defined('TYPO3') or die('Access denied.');

use TYPO3\CMS\Core\Utility\ExtensionManagementUtility;
use TYPO3\CMS\Extbase\Utility\ExtensionUtility;

(static function (): void {
    ExtensionUtility::registerPlugin(
        'GoogleReviewsWidget',
        'Widget',
        'Google Reviews Widget'
    );

    $pluginSignature = 'googlereviewswidget_widget';
    $legacyPluginSignature = 'google_reviews_widget_widget';

    $GLOBALS['TCA']['tt_content']['types']['list']['subtypes_addlist'][$pluginSignature] = 'pi_flexform';
    $GLOBALS['TCA']['tt_content']['types']['list']['subtypes_addlist'][$legacyPluginSignature] = 'pi_flexform';
    ExtensionManagementUtility::addPiFlexFormValue(
        $pluginSignature,
        'FILE:EXT:google_reviews_widget/Configuration/FlexForms/GoogleReviews.xml',
        'list'
    );
    ExtensionManagementUtility::addPiFlexFormValue(
        $legacyPluginSignature,
        'FILE:EXT:google_reviews_widget/Configuration/FlexForms/GoogleReviews.xml',
        'list'
    );

    ExtensionManagementUtility::addStaticFile(
        'google_reviews_widget',
        'Configuration/TypoScript',
        'Google Reviews Widget'
    );
})();
