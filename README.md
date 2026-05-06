# Google Reviews Widget for TYPO3

[![TYPO3 12](https://img.shields.io/badge/TYPO3-12-orange.svg)](https://get.typo3.org/version/12)
[![TYPO3 13](https://img.shields.io/badge/TYPO3-13-orange.svg)](https://get.typo3.org/version/13)
[![License: GPL v2+](https://img.shields.io/badge/License-GPL_v2+-blue.svg)](https://www.gnu.org/licenses/gpl-2.0)

A powerful TYPO3 extension that displays Google Reviews from any public Google Maps business URL **without requiring a Google API key**. Features multiple responsive layouts, lightbox photo galleries, and robust scraping architecture.

## Features

- **No API Key Required** - Scrapes public Google Maps data directly
- **Multiple Layouts**: Badge, Carousel, Slider, Wall, Sidebar, Floating Badge
- **Fully Responsive** - Mobile-optimized with touch support
- **Photo Lightbox** - Gallery viewing with keyboard navigation  
- **Multilingual** - German translations included
- **Smart Caching** - Configurable cache TTL to minimize scraping
- **Accessibility** - ARIA labels and keyboard navigation
- **Flexible Integration** - Easy template and styling customization

## Layout Showcase

| Layout | Description | Best For |
|--------|-------------|----------|
| **Badge** | Compact rating display | Sidebars, footers |
| **Carousel** | Multi-review slider | Homepage features |
| **Wall** | Masonry grid layout | Testimonial pages |
| **Sidebar** | Single review focus | Content sidebars |
| **Slider** | Centered single review | Hero sections |
| **Floating Badge** | Fixed position overlay | Site-wide display |

## One-Click Installation

**Copy and paste this command to install:**

```bash
composer require scopestyle/google-reviews-widget
```
> **Tip**: Click the copy button in the code block above to copy the command instantly!

## Quick Start

### Install via Composer

```bash
composer require scopestyle/google-reviews-widget
```

### Setup Extension

```bash
vendor/bin/typo3 extension:setup
vendor/bin/typo3 cache:flush
```

### Add to Page
1. Insert **Google Reviews Widget** plugin
2. Paste your Google Maps business URL
3. Configure layout and settings
4. Done!

## Installation

### Option 1: Composer (Recommended)

Add to your TYPO3 project's `composer.json`:

```json
{
    "repositories": [
        {
            "type": "vcs", 
            "url": "git@github.com:Scopestyle/typo3-google-reviews-widget.git"
        }
    ],
    "require": {
        "scopestyle/google-reviews-widget": "^1.0"
    }
}
```

### Option 2: Manual Installation
1. Download extension files
2. Place in `packages/google_reviews_widget/` 
3. Activate in Extension Manager

## Requirements

### Runtime Dependencies
- **TYPO3**: 12.4+ or 13.4+
- **PHP**: 8.1+
- **Node.js**: For Playwright scraper
- **Playwright**: Browser automation

### Setup Playwright
```bash
npm install playwright
npx playwright install chromium
```

## Configuration

### Backend Settings
Configure in plugin settings:
- **Google Maps URL**: Your business URL
- **Max Reviews**: Number to display (default: 6)
- **Cache TTL**: Hours to cache data (default: 6) 
- **Layout**: Choose from 6 available layouts
- **Hide Photos**: Toggle photo display
- **Color Mode**: Light or dark theme

### Advanced Configuration
Extension Manager settings:
- `nodeBinary`: Path to Node.js executable
- `playwrightScriptPath`: Custom scraper script path
- `allowCliExecution`: Enable/disable scraping
- `commandTimeout`: Scraper timeout (seconds)

## Architecture

### Scraping Strategy
This extension implements a robust dual-scraper approach:

1. **`PlaywrightCliScraper`** (Primary)
   - Handles dynamic JavaScript-rendered content
   - Full browser automation with Chromium
   - Robust against Google Maps changes

2. **`HttpFallbackScraper`** (Backup)  
   - Lightweight HTTP-based parsing
   - Fallback for when Playwright fails
   - Faster but less reliable

### File Structure
```
Classes/
├── Controller/ReviewsController.php       # Main plugin controller 
├── Service/GoogleReviewsProvider.php     # Data fetching service
├── Service/Scraper/                       # Scraping implementations
├── ViewHelpers/                          # Custom Fluid helpers
Configuration/
├── FlexForms/GoogleReviews.xml           # Backend form config
├── TypoScript/                           # Frontend integration
Resources/
├── Private/Templates/Reviews/            # Fluid templates
├── Private/Partials/Reviews/             # Reusable components  
├── Public/Css/                          # Layout stylesheets
├── Public/JavaScript/                    # Interactive features
```

## Customization

### Custom Templates
Override templates in your sitepackage:

```typoscript
plugin.tx_googlereviewswidget {
    view {
        templateRootPaths {
            20 = EXT:your_sitepackage/Resources/Private/Templates/Extensions/GoogleReviews/
        }
        partialRootPaths {
            20 = EXT:your_sitepackage/Resources/Private/Partials/Extensions/GoogleReviews/
        }
    }
}
```

### Custom Styling
Add your own CSS:

```typoscript  
page.includeCSS {
    googleReviewsCustom = EXT:your_sitepackage/Resources/Public/Css/google-reviews-custom.css
}
```

Target specific layouts:
```css
.grw-widget--layout-carousel { /* Carousel specific styles */ }
.grw-widget--layout-wall { /* Wall specific styles */ }
.grw-widget--theme-dark { /* Dark theme overrides */ }
```

## Troubleshooting

### Common Issues

**Reviews not loading?**
- Check Google Maps URL format
- Verify Node.js and Playwright installation  
- Check TYPO3 cache and clear if needed
- Review extension logs

**Styling issues?**
- Clear TYPO3 frontend cache
- Check for CSS conflicts
- Verify TypoScript inclusion

**Performance concerns?**
- Increase cache TTL in plugin settings
- Monitor scraping frequency
- Consider CDN for images

### Debug Mode
Enable detailed logging in Extension Manager settings.

## Contributing

We welcome contributions! Please:

1. Fork the repository
2. Create a feature branch
3. Follow PSR-12 coding standards
4. Add tests for new functionality
5. Submit a pull request

### Development Setup
```bash
git clone https://github.com/Scopestyle/typo3-google-reviews-widget.git
cd typo3-google-reviews-widget
ddev start
ddev composer install
```

## License

This project is licensed under the **GPL-2.0-or-later** license - see the [LICENSE](LICENSE) file for details.

## Legal & Compliance

**Important**: Web scraping may be subject to terms of service and local laws. Please:
- Review Google's Terms of Service
- Ensure compliance with applicable laws
- Use respectfully with appropriate caching
- Consider rate limiting in high-traffic scenarios

## Built With

- **TYPO3 CMS** - Content Management System
- **Playwright** - Browser automation
- **Symfony Components** - HTTP client and utilities  
- **Fluid** - TYPO3 templating engine

## Support

- **Issues**: [GitHub Issues](https://github.com/Scopestyle/typo3-google-reviews-widget/issues)
- **Documentation**: This README + inline code documentation
- **TYPO3 Community**: [TYPO3 Slack](https://typo3.org/community/meet/chat-slack)
- **Website**: [www.viddeo.de](https://www.viddeo.de)

---

Made with ❤️ for the TYPO3 community
