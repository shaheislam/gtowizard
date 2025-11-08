# GTO Wizard to Anki Automation

Automated system for capturing GTO poker scenarios from GTO Wizard and converting them into Anki flashcards for study and training.

## Features

- 🎮 Automated navigation of GTO Wizard interface
- 📸 Screenshot capture of poker scenarios and solutions
- 🃏 Anki flashcard generation with proper formatting
- 📚 Automatic deck organization by situation type
- 🔄 Batch processing capabilities
- 📊 Progress tracking and logging

## Prerequisites

- Node.js (v18+)
- Python 3.9+
- Anki desktop application
- AnkiConnect plugin for Anki
- GTO Wizard account

## Project Structure

```
gtowizard/
├── src/
│   ├── browser/           # Playwright browser automation
│   ├── capture/          # Screenshot capture logic
│   ├── anki/            # Anki integration
│   ├── processors/      # Image and data processing
│   └── utils/           # Utility functions
├── config/              # Configuration files
├── templates/           # Anki card templates
├── output/             # Generated flashcards and screenshots
└── scripts/            # Setup and utility scripts
```

## Quick Start

1. Install dependencies:
```bash
npm install
pip install -r requirements.txt
```

2. Configure GTO Wizard credentials in `.env`

3. Start AnkiConnect in Anki desktop app

4. Run the automation:
```bash
npm run capture
```

## Configuration

See `config/settings.json` for customization options.

## License

Private project - All rights reserved