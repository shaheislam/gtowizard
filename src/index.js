#!/usr/bin/env node

import { config } from 'dotenv';
import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { GTOWizardAutomation } from './browser/gtoWizardAutomation.js';
import { ScenarioManager } from './scenarios/scenarioManager.js';
import { AnkiIntegration } from './anki/ankiIntegration.js';
import { CaptureWorkflow } from './workflows/captureWorkflow.js';
import winston from 'winston';
import fs from 'fs/promises';
import path from 'path';

// Load environment variables
config();

// Configure logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(info => `${info.timestamp} [${info.level}]: ${info.message}`)
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    new winston.transports.File({
      filename: './logs/app.log',
      maxsize: 5242880, // 5MB
      maxFiles: 5
    })
  ]
});

// Create CLI program
const program = new Command();

program
  .name('gto-wizard-anki')
  .description('Automated GTO Wizard to Anki flashcard generator')
  .version('1.0.0');

// Main capture command
program
  .command('capture')
  .description('Capture GTO Wizard scenarios and create Anki flashcards')
  .option('-m, --mode <type>', 'Capture mode (preflop/postflop/both)', 'both')
  .option('-c, --count <number>', 'Number of scenarios to capture', '10')
  .option('-d, --deck <name>', 'Target Anki deck name')
  .option('--headless', 'Run browser in headless mode')
  .option('--dry-run', 'Capture screenshots without creating Anki cards')
  .action(async (options) => {
    console.log(chalk.blue.bold('\n🎰 GTO Wizard to Anki Automation\n'));

    try {
      // Validate environment
      await validateEnvironment();

      // Initialize components
      const automation = new GTOWizardAutomation({
        headless: options.headless,
        outputDir: process.env.SCREENSHOTS_DIR || './output/screenshots'
      });

      const scenarioManager = new ScenarioManager();
      const ankiIntegration = new AnkiIntegration();

      // Create workflow
      const workflow = new CaptureWorkflow({
        automation,
        scenarioManager,
        ankiIntegration,
        logger
      });

      // Get credentials
      const credentials = await getCredentials();

      // Initialize browser and login
      console.log(chalk.yellow('🌐 Initializing browser...'));
      await automation.initialize();

      console.log(chalk.yellow('🔐 Logging in to GTO Wizard...'));
      await automation.login(credentials.email, credentials.password);

      // Test Anki connection
      if (!options.dryRun) {
        console.log(chalk.yellow('📚 Testing Anki connection...'));
        const ankiConnected = await ankiIntegration.testConnection();
        if (!ankiConnected) {
          throw new Error('Cannot connect to Anki. Make sure Anki is running with AnkiConnect installed.');
        }
      }

      // Load scenarios based on mode
      const scenarios = await scenarioManager.loadScenarios(options.mode, parseInt(options.count));

      console.log(chalk.green(`\n✅ Ready to capture ${scenarios.length} scenarios\n`));

      // Process scenarios
      const results = await workflow.processScenarios(scenarios, {
        dryRun: options.dryRun,
        targetDeck: options.deck
      });

      // Display results
      displayResults(results);

      // Cleanup
      await automation.cleanup();

      console.log(chalk.green.bold('\n✨ Automation complete!\n'));

    } catch (error) {
      logger.error('Automation failed:', error);
      console.error(chalk.red(`\n❌ Error: ${error.message}\n`));
      process.exit(1);
    }
  });

// Interactive setup command
program
  .command('setup')
  .description('Interactive setup wizard')
  .action(async () => {
    console.log(chalk.blue.bold('\n🛠️  GTO Wizard Anki Setup Wizard\n'));

    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'email',
        message: 'GTO Wizard email:',
        validate: (input) => input.includes('@') || 'Please enter a valid email'
      },
      {
        type: 'password',
        name: 'password',
        message: 'GTO Wizard password:',
        mask: '*'
      },
      {
        type: 'confirm',
        name: 'headless',
        message: 'Run browser in headless mode?',
        default: false
      },
      {
        type: 'input',
        name: 'ankiUrl',
        message: 'AnkiConnect URL:',
        default: 'http://localhost:8765'
      },
      {
        type: 'input',
        name: 'outputDir',
        message: 'Output directory for screenshots:',
        default: './output/screenshots'
      }
    ]);

    // Create .env file
    const envContent = `# GTO Wizard Credentials
GTO_WIZARD_EMAIL=${answers.email}
GTO_WIZARD_PASSWORD=${answers.password}

# Anki Configuration
ANKI_CONNECT_URL=${answers.ankiUrl}

# Browser Settings
HEADLESS_MODE=${answers.headless}

# Output Settings
SCREENSHOTS_DIR=${answers.outputDir}

# Logging
LOG_LEVEL=info
LOG_FILE=./logs/automation.log
`;

    await fs.writeFile('.env', envContent);
    console.log(chalk.green('\n✅ Configuration saved to .env file\n'));

    // Test connection
    const testConnection = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'test',
        message: 'Would you like to test the configuration?',
        default: true
      }
    ]);

    if (testConnection.test) {
      await testConfiguration();
    }
  });

// Test command
program
  .command('test')
  .description('Test browser automation and Anki connection')
  .action(async () => {
    await testConfiguration();
  });

// Scenario management commands
program
  .command('scenarios')
  .description('Manage capture scenarios')
  .option('-l, --list', 'List available scenarios')
  .option('-a, --add', 'Add a new scenario')
  .option('-e, --edit <id>', 'Edit a scenario')
  .action(async (options) => {
    const manager = new ScenarioManager();

    if (options.list) {
      const scenarios = await manager.getAllScenarios();
      console.log(chalk.blue.bold('\n📋 Available Scenarios:\n'));
      scenarios.forEach((s, i) => {
        console.log(`${i + 1}. ${s.name} (${s.type})`);
        console.log(`   ${s.description}`);
      });
    } else if (options.add) {
      await interactiveScenarioCreation(manager);
    } else if (options.edit) {
      await editScenario(manager, options.edit);
    }
  });

// Helper functions
async function validateEnvironment() {
  // Check for required environment variables
  const required = ['GTO_WIZARD_EMAIL', 'GTO_WIZARD_PASSWORD'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      'Run "npm run setup" to configure the application.'
    );
  }

  // Ensure directories exist
  const dirs = ['./logs', './output', './output/screenshots', './output/temp'];
  for (const dir of dirs) {
    await fs.mkdir(dir, { recursive: true });
  }
}

async function getCredentials() {
  const email = process.env.GTO_WIZARD_EMAIL;
  const password = process.env.GTO_WIZARD_PASSWORD;

  if (!email || !password) {
    console.log(chalk.yellow('Credentials not found in environment.'));
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'email',
        message: 'GTO Wizard email:',
        validate: (input) => input.includes('@') || 'Please enter a valid email'
      },
      {
        type: 'password',
        name: 'password',
        message: 'GTO Wizard password:',
        mask: '*'
      }
    ]);
    return answers;
  }

  return { email, password };
}

async function testConfiguration() {
  console.log(chalk.yellow('\n🧪 Testing configuration...\n'));

  try {
    // Test browser automation
    console.log('Testing browser automation...');
    const automation = new GTOWizardAutomation({ headless: false });
    await automation.initialize();
    console.log(chalk.green('✅ Browser automation working'));
    await automation.cleanup();

    // Test Anki connection
    console.log('Testing Anki connection...');
    const anki = new AnkiIntegration();
    const connected = await anki.testConnection();
    if (connected) {
      console.log(chalk.green('✅ Anki connection successful'));
    } else {
      console.log(chalk.red('❌ Cannot connect to Anki'));
    }

    console.log(chalk.green('\n✅ Configuration test complete\n'));
  } catch (error) {
    console.error(chalk.red(`\n❌ Configuration test failed: ${error.message}\n`));
  }
}

function displayResults(results) {
  console.log(chalk.blue.bold('\n📊 Capture Results:\n'));

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(chalk.green(`✅ Successful: ${successful.length}`));
  console.log(chalk.red(`❌ Failed: ${failed.length}`));

  if (successful.length > 0) {
    console.log(chalk.gray('\nCreated flashcards:'));
    successful.forEach(r => {
      console.log(`  - ${r.scenario.name}: Card ID ${r.cardId}`);
    });
  }

  if (failed.length > 0) {
    console.log(chalk.gray('\nFailed scenarios:'));
    failed.forEach(r => {
      console.log(`  - ${r.scenario.name}: ${r.error}`);
    });
  }
}

async function interactiveScenarioCreation(manager) {
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: 'Scenario name:'
    },
    {
      type: 'list',
      name: 'type',
      message: 'Scenario type:',
      choices: ['preflop', 'flop', 'turn', 'river']
    },
    {
      type: 'input',
      name: 'description',
      message: 'Description:'
    },
    // Add more scenario-specific questions here
  ]);

  await manager.addScenario(answers);
  console.log(chalk.green('✅ Scenario added successfully'));
}

async function editScenario(manager, id) {
  // Implementation for editing scenarios
  console.log('Edit scenario functionality coming soon...');
}

// Parse command line arguments
program.parse(process.argv);

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}