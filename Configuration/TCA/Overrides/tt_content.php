<?php

defined('TYPO3') or die('Access denied.');

$pluginSignatures = [
	'googlereviewswidget_widget',
	'google_reviews_widget_widget',
];

foreach ($pluginSignatures as $pluginSignature) {
	$GLOBALS['TCA']['tt_content']['types']['list']['subtypes_excludelist'][$pluginSignature] = 'select_key,pages,recursive';
	$GLOBALS['TCA']['tt_content']['types']['list']['subtypes_addlist'][$pluginSignature] = 'pi_flexform,layout';
	$GLOBALS['TCA']['tt_content']['types']['list']['previewRenderer'][$pluginSignature] = \WCG\GoogleReviewsWidget\Backend\Preview\GoogleReviewsPreviewRenderer::class;
}
