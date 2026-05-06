<?php

$EM_CONF[$_EXTKEY] = [
    'title' => 'Google Reviews Widget',
    'description' => 'Render Google reviews from a public Google Maps business URL without API keys.',
    'category' => 'plugin',
    'author' => 'WCG',
    'author_email' => 'dev@wcg.de',
    'author_company' => 'WCG GmbH',
    'state' => 'beta',
    'version' => '1.0.0',
    'constraints' => [
        'depends' => [
            'typo3' => '13.4.0-13.9.99',
        ],
        'conflicts' => [],
        'suggests' => [],
    ],
];
