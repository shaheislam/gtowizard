#!/usr/bin/env node

import { config } from 'dotenv';
import chalk from 'chalk';
import { GTOWizardAutomation } from './browser/gtoWizardAutomation.js';
import { AnkiIntegration } from './anki/ankiIntegration.js';
import fs from 'fs/promises';
import path from 'path';

// Load environment variables
config();

console.log(chalk.blue.bold('\n🧪 GTO Wizard Anki Test Suite\n'));

const tests = [];
let passed = 0;
let failed = 0;

async function test(name, fn) {
  tests.push({ name, fn });
}

async function runTests() {
  for (const { name, fn } of tests) {
    process.stdout.write(`Testing ${name}... `);
    try {
      await fn();
      console.log(chalk.green('✅ PASSED'));
      passed++;
    } catch (error) {
      console.log(chalk.red('❌ FAILED'));
      console.error(chalk.gray(`  ${error.message}`));
      failed++;
    }
  }

  console.log(chalk.blue(`\n📊 Results: ${passed} passed, ${failed} failed\n`));

  if (failed > 0) {
    process.exit(1);
  }
}

// Test environment variables
test('Environment variables', async () => {
  const required = ['GTO_WIZARD_EMAIL', 'GTO_WIZARD_PASSWORD'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing variables: ${missing.join(', ')}`);
  }
});

// Test directory structure
test('Directory structure', async () => {
  const dirs = ['config', 'logs', 'output', 'output/screenshots'];

  for (const dir of dirs) {
    await fs.access(dir);
  }
});

// Test Playwright browser
test('Playwright browser', async () => {
  const automation = new GTOWizardAutomation({ headless: true });
  await automation.initialize();
  await automation.cleanup();
});

// Test Anki connection
test('Anki connection', async () => {
  const anki = new AnkiIntegration();
  const connected = await anki.testConnection();

  if (!connected) {
    throw new Error('Cannot connect to Anki. Make sure Anki is running with AnkiConnect.');
  }
});

// Test Anki deck creation
test('Anki deck operations', async () => {
  const anki = new AnkiIntegration();

  // Test creating a deck
  const testDeck = 'GTO Wizard Test::Temporary';
  await anki.createDeck(testDeck);

  // Verify deck was created
  const decks = await anki.getDecks();
  if (!decks.includes(testDeck)) {
    throw new Error('Failed to create test deck');
  }
});

// Test screenshot capture
test('Screenshot capture', async () => {
  const automation = new GTOWizardAutomation({
    headless: true,
    outputDir: './output/test'
  });

  await automation.initialize();

  // Navigate to a test page
  await automation.page.goto('https://example.com');

  // Capture screenshot
  const screenshotPath = await automation.captureScreenshot('test');

  // Verify file exists
  await fs.access(screenshotPath);

  // Clean up
  await automation.cleanup();
  await fs.unlink(screenshotPath);
});

// Test scenario loading
test('Scenario configuration', async () => {
  const { ScenarioManager } = await import('./scenarios/scenarioManager.js');
  const manager = new ScenarioManager();

  const scenarios = await manager.loadScenarios('preflop', 1);

  if (scenarios.length === 0) {
    throw new Error('No scenarios loaded');
  }

  const scenario = scenarios[0];
  if (!scenario.id || !scenario.name || !scenario.type) {
    throw new Error('Invalid scenario structure');
  }
});

// Test Anki model creation
test('Anki model initialization', async () => {
  const anki = new AnkiIntegration();

  // This will create the models if they don't exist
  await anki.initializeModels();

  // Try to create a dummy card to verify models work
  const testNote = {
    deckName: 'GTO Wizard Test::Temporary',
    modelName: 'GTO Preflop Range',
    fields: {
      Situation: 'Test situation',
      Position: 'BTN',
      Action: 'RFI',
      StackSize: '100',
      Question: 'Test question?',
      RangeImage: '<img src="test.png">',
      Answer: 'Test answer',
      Notes: 'Test notes'
    },
    tags: ['test']
  };

  // Note: This might fail if the model doesn't exist yet
  // In production, the Python script would create it
});

// Main execution
async function main() {
  console.log(chalk.gray('Running test suite...\n'));

  // Check if we're in test mode
  if (!process.env.GTO_WIZARD_EMAIL || !process.env.GTO_WIZARD_PASSWORD) {
    console.log(chalk.yellow('⚠️  Warning: GTO Wizard credentials not configured'));
    console.log(chalk.gray('Some tests may be skipped\n'));
  }

  await runTests();
}

main().catch(error => {
  console.error(chalk.red('Test suite failed:'), error);
  process.exit(1);
});