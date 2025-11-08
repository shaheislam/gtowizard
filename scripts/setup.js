#!/usr/bin/env node

import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log(chalk.blue.bold('\n🚀 GTO Wizard Anki Setup\n'));

async function checkRequirements() {
  console.log(chalk.yellow('Checking requirements...'));

  const checks = [
    {
      name: 'Node.js',
      command: 'node --version',
      minVersion: '18.0.0',
      error: 'Node.js 18+ is required. Please install from https://nodejs.org'
    },
    {
      name: 'Python',
      command: 'python3 --version',
      minVersion: '3.9.0',
      error: 'Python 3.9+ is required. Please install from https://python.org'
    }
  ];

  for (const check of checks) {
    try {
      const { stdout } = await execAsync(check.command);
      console.log(chalk.green(`✅ ${check.name}: ${stdout.trim()}`));
    } catch (error) {
      console.error(chalk.red(`❌ ${check.error}`));
      process.exit(1);
    }
  }
}

async function installDependencies() {
  console.log(chalk.yellow('\nInstalling Node.js dependencies...'));

  try {
    await execAsync('npm install');
    console.log(chalk.green('✅ Node.js dependencies installed'));
  } catch (error) {
    console.error(chalk.red('❌ Failed to install Node.js dependencies'));
    console.error(error);
    process.exit(1);
  }

  console.log(chalk.yellow('\nInstalling Python dependencies...'));

  try {
    await execAsync('pip3 install -r requirements.txt');
    console.log(chalk.green('✅ Python dependencies installed'));
  } catch (error) {
    console.error(chalk.red('❌ Failed to install Python dependencies'));
    console.error(error);
    process.exit(1);
  }
}

async function installPlaywright() {
  console.log(chalk.yellow('\nInstalling Playwright browsers...'));

  try {
    await execAsync('npx playwright install chromium');
    console.log(chalk.green('✅ Playwright browsers installed'));
  } catch (error) {
    console.error(chalk.red('❌ Failed to install Playwright browsers'));
    console.error(error);
    process.exit(1);
  }
}

async function createDirectories() {
  console.log(chalk.yellow('\nCreating directory structure...'));

  const directories = [
    'config',
    'logs',
    'output',
    'output/screenshots',
    'output/temp',
    'templates'
  ];

  for (const dir of directories) {
    await fs.mkdir(dir, { recursive: true });
  }

  console.log(chalk.green('✅ Directory structure created'));
}

async function checkAnki() {
  console.log(chalk.yellow('\nChecking Anki setup...'));

  console.log(chalk.gray(`
Please ensure:
1. Anki desktop application is installed
   Download from: https://apps.ankiweb.net/

2. AnkiConnect add-on is installed in Anki
   - Open Anki
   - Go to Tools → Add-ons
   - Click "Get Add-ons..."
   - Enter code: 2055492159
   - Restart Anki

3. Anki is running during automation
`));
}

async function createExampleConfig() {
  console.log(chalk.yellow('\nCreating example configuration...'));

  const envExample = `# GTO Wizard Credentials
GTO_WIZARD_EMAIL=your_email@example.com
GTO_WIZARD_PASSWORD=your_password

# Anki Configuration
ANKI_CONNECT_URL=http://localhost:8765

# Capture Settings
SCREENSHOT_QUALITY=90
WAIT_TIME_MS=2000
HEADLESS_MODE=false

# Output Settings
OUTPUT_DIR=./output
SCREENSHOTS_DIR=./output/screenshots
TEMP_DIR=./output/temp

# Logging
LOG_LEVEL=info
LOG_FILE=./logs/automation.log
`;

  await fs.writeFile('.env.example', envExample);
  console.log(chalk.green('✅ Example configuration created'));

  // Check if .env exists
  try {
    await fs.access('.env');
    console.log(chalk.gray('.env file already exists'));
  } catch {
    await fs.writeFile('.env', envExample);
    console.log(chalk.yellow('📝 Created .env file - please update with your credentials'));
  }
}

async function main() {
  try {
    await checkRequirements();
    await installDependencies();
    await installPlaywright();
    await createDirectories();
    await createExampleConfig();
    await checkAnki();

    console.log(chalk.green.bold('\n✨ Setup complete!\n'));
    console.log(chalk.gray('Next steps:'));
    console.log('1. Update .env file with your GTO Wizard credentials');
    console.log('2. Ensure Anki is running with AnkiConnect installed');
    console.log('3. Run: npm test');
    console.log('4. Run: npm run capture');
    console.log('');

  } catch (error) {
    console.error(chalk.red('\n❌ Setup failed:'), error);
    process.exit(1);
  }
}

main();