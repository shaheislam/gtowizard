# GTO Wizard to Anki User Guide

## Table of Contents
1. [Overview](#overview)
2. [Installation](#installation)
3. [Configuration](#configuration)
4. [Usage](#usage)
5. [Customization](#customization)
6. [Troubleshooting](#troubleshooting)

## Overview

This automation tool captures poker strategy scenarios from GTO Wizard and automatically creates Anki flashcards for study. It uses Playwright for browser automation and AnkiConnect for seamless integration with your Anki desktop application.

### Features
- **Automated Navigation**: Browses GTO Wizard scenarios automatically
- **Smart Screenshot Capture**: Captures range charts, action frequencies, and sizing strategies
- **Organized Decks**: Automatically sorts cards into appropriate decks (Preflop, Flop, Turn, River)
- **Rich Card Templates**: Custom-designed cards optimized for poker study
- **Batch Processing**: Capture multiple scenarios in one session

## Installation

### Prerequisites

1. **Software Requirements**:
   - Node.js 18+ ([Download](https://nodejs.org))
   - Python 3.9+ ([Download](https://python.org))
   - Anki Desktop ([Download](https://apps.ankiweb.net))
   - GTO Wizard subscription

2. **Anki Setup**:
   - Install AnkiConnect add-on:
     1. Open Anki
     2. Go to Tools → Add-ons
     3. Click "Get Add-ons..."
     4. Enter code: `2055492159`
     5. Restart Anki

### Quick Setup

```bash
# Clone the repository
git clone <repository-url>
cd gtowizard

# Run the setup script
npm run setup

# Configure your credentials
cp .env.example .env
# Edit .env with your GTO Wizard credentials

# Test the installation
npm test
```

## Configuration

### Environment Variables (.env)

```env
# GTO Wizard Credentials
GTO_WIZARD_EMAIL=your_email@example.com
GTO_WIZARD_PASSWORD=your_password

# Browser Settings
HEADLESS_MODE=false  # Set to true to hide browser

# Capture Settings
SCREENSHOT_QUALITY=90  # Image quality (1-100)
WAIT_TIME_MS=2000      # Wait time between actions
```

### Scenario Configuration

Scenarios are defined in `config/scenarios.json`. Each scenario includes:
- Navigation instructions
- Elements to capture
- Card generation parameters

## Usage

### Basic Commands

```bash
# Capture all scenarios (interactive)
npm run capture

# Capture preflop scenarios only
npm run capture -- --mode preflop

# Capture postflop scenarios
npm run capture -- --mode postflop

# Capture specific number of scenarios
npm run capture -- --count 5

# Run in headless mode (no browser window)
npm run capture -- --headless

# Dry run (capture screenshots without creating cards)
npm run capture -- --dry-run
```

### Interactive Setup

```bash
# Run the interactive setup wizard
npm run setup
```

This will guide you through:
1. Installing dependencies
2. Configuring credentials
3. Testing connections
4. Creating initial decks

### Workflow Example

1. **Start Anki**: Make sure Anki is running with AnkiConnect

2. **Run Capture**:
```bash
npm run capture -- --mode preflop --count 10
```

3. **Monitor Progress**: The tool will show:
   - Login status
   - Current scenario being processed
   - Screenshots being captured
   - Cards being created

4. **Review in Anki**: Cards are immediately available in Anki

## Customization

### Adding Custom Scenarios

1. Edit `config/scenarios.json`:
```json
{
  "id": "custom_spot",
  "name": "Custom Scenario",
  "type": "flop",
  "navigation": {
    "board": "Ah Kd 5c",
    "position": "BTN",
    "potSize": 10,
    "stackSize": 95
  },
  "capture": {
    "elements": [".range-grid", ".action-frequencies"],
    "waitTime": 3000
  }
}
```

2. Or use the CLI:
```bash
npm run capture scenarios --add
```

### Custom Card Templates

Modify card templates in `src/anki/ankiConnector.py`:
- Edit CSS styling
- Add new fields
- Change card layout

### Deck Structure

Default deck hierarchy:
```
GTO Wizard/
├── Preflop Ranges/
└── Postflop/
    ├── Flop/
    ├── Turn/
    └── River/
```

To use custom decks:
```bash
npm run capture -- --deck "My Custom Deck"
```

## Troubleshooting

### Common Issues

#### Cannot connect to Anki
- **Solution**:
  1. Ensure Anki is running
  2. Check AnkiConnect is installed
  3. Verify firewall isn't blocking port 8765

#### Browser automation fails
- **Solution**:
  1. Run `npx playwright install chromium`
  2. Check GTO Wizard credentials
  3. Try with `--headless false` to debug

#### Screenshots not capturing correctly
- **Solution**:
  1. Increase `WAIT_TIME_MS` in .env
  2. Check element selectors in scenarios
  3. Verify GTO Wizard UI hasn't changed

#### Cards not appearing in Anki
- **Solution**:
  1. Check Anki is synced
  2. Verify deck names match
  3. Look for error messages in logs

### Debug Mode

Enable detailed logging:
```env
LOG_LEVEL=debug
```

View logs:
```bash
tail -f logs/automation.log
```

### Testing Individual Components

```bash
# Test browser only
node -e "import('./src/browser/gtoWizardAutomation.js').then(m => /* test code */)"

# Test Anki connection only
python3 src/anki/ankiConnector.py

# Test specific scenario
npm run capture -- --mode preflop --count 1
```

## Advanced Usage

### Batch Processing

Create a batch file `batch.json`:
```json
{
  "sessions": [
    {
      "mode": "preflop",
      "count": 20,
      "deck": "GTO Study::Preflop"
    },
    {
      "mode": "flop",
      "count": 15,
      "deck": "GTO Study::Postflop"
    }
  ]
}
```

Run batch:
```bash
node scripts/batch.js batch.json
```

### Scheduling

Use cron (Unix/Mac) or Task Scheduler (Windows):
```bash
# Daily at 9 AM
0 9 * * * cd /path/to/gtowizard && npm run capture -- --mode both --count 10
```

### API Integration

The tool can be integrated programmatically:
```javascript
import { GTOWizardAutomation } from './src/browser/gtoWizardAutomation.js';
import { AnkiIntegration } from './src/anki/ankiIntegration.js';

const automation = new GTOWizardAutomation();
const anki = new AnkiIntegration();

// Your custom logic here
```

## Best Practices

1. **Regular Study**: Capture 10-20 scenarios daily
2. **Review First**: Review existing cards before capturing new ones
3. **Organize by Topic**: Use tags and decks to organize study material
4. **Update Scenarios**: Regularly update scenarios.json with new spots
5. **Backup**: Regularly backup your Anki collection

## Support

For issues or questions:
1. Check the [Troubleshooting](#troubleshooting) section
2. Review logs in `logs/automation.log`
3. Create an issue on GitHub with:
   - Error messages
   - Steps to reproduce
   - System information