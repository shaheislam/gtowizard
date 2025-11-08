import { chromium } from 'playwright';
import winston from 'winston';
import path from 'path';
import fs from 'fs/promises';

// Configure logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.simple()
    }),
    new winston.transports.File({
      filename: process.env.LOG_FILE || './logs/automation.log'
    })
  ]
});

export class GTOWizardAutomation {
  constructor(config = {}) {
    this.config = {
      headless: config.headless ?? (process.env.HEADLESS_MODE === 'true'),
      waitTime: config.waitTime || parseInt(process.env.WAIT_TIME_MS) || 2000,
      screenshotQuality: config.screenshotQuality || parseInt(process.env.SCREENSHOT_QUALITY) || 90,
      outputDir: config.outputDir || process.env.SCREENSHOTS_DIR || './output/screenshots',
      ...config
    };

    this.browser = null;
    this.page = null;
    this.context = null;
    this.isLoggedIn = false;
  }

  async initialize() {
    logger.info('Initializing browser...');

    // Launch browser with appropriate settings
    this.browser = await chromium.launch({
      headless: this.config.headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--no-sandbox'
      ]
    });

    // Create context with viewport and user agent
    this.context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
    });

    this.page = await this.context.newPage();

    // Set up request interception for debugging
    this.page.on('response', response => {
      if (response.status() >= 400) {
        logger.warn(`HTTP ${response.status()} - ${response.url()}`);
      }
    });

    logger.info('Browser initialized successfully');
  }

  async login(email, password) {
    logger.info('Attempting to log in to GTO Wizard...');

    try {
      // Navigate to GTO Wizard
      await this.page.goto('https://app.gtowizard.com/signin', {
        waitUntil: 'networkidle'
      });

      // Wait for login form
      await this.page.waitForSelector('input[type="email"]', { timeout: 10000 });

      // Fill in credentials
      await this.page.fill('input[type="email"]', email);
      await this.page.fill('input[type="password"]', password);

      // Click login button
      await this.page.click('button[type="submit"]');

      // Wait for navigation to complete
      await this.page.waitForURL('**/app.gtowizard.com/**', {
        timeout: 15000,
        waitUntil: 'networkidle'
      });

      this.isLoggedIn = true;
      logger.info('Successfully logged in to GTO Wizard');

      // Wait a bit for the page to fully load
      await this.page.waitForTimeout(this.config.waitTime);

    } catch (error) {
      logger.error('Login failed:', error);
      throw new Error(`Failed to login: ${error.message}`);
    }
  }

  async navigateToScenario(scenario) {
    logger.info(`Navigating to scenario: ${JSON.stringify(scenario)}`);

    // Navigate based on scenario type
    if (scenario.type === 'preflop') {
      await this.navigateToPreflop(scenario);
    } else if (scenario.type === 'postflop') {
      await this.navigateToPostflop(scenario);
    } else {
      throw new Error(`Unknown scenario type: ${scenario.type}`);
    }
  }

  async navigateToPreflop(scenario) {
    // Navigate to preflop trainer or specific situation
    await this.page.goto('https://app.gtowizard.com/solutions', {
      waitUntil: 'networkidle'
    });

    // Set up the specific preflop scenario
    // This would include selecting:
    // - Game type (cash/tournament)
    // - Stack size
    // - Position
    // - Action sequence

    await this.page.waitForTimeout(this.config.waitTime);
  }

  async navigateToPostflop(scenario) {
    // Navigate to postflop solutions
    await this.page.goto('https://app.gtowizard.com/solutions', {
      waitUntil: 'networkidle'
    });

    // Set up the specific postflop scenario
    // This would include:
    // - Board texture
    // - Pot size
    // - Stack sizes
    // - Previous actions

    await this.page.waitForTimeout(this.config.waitTime);
  }

  async captureScreenshot(name, element = null) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${name}_${timestamp}.png`;
    const filepath = path.join(this.config.outputDir, filename);

    // Ensure output directory exists
    await fs.mkdir(this.config.outputDir, { recursive: true });

    const options = {
      path: filepath,
      quality: this.config.screenshotQuality,
      fullPage: !element
    };

    if (element) {
      // Capture specific element
      const el = await this.page.locator(element);
      await el.screenshot(options);
    } else {
      // Capture full page or viewport
      await this.page.screenshot(options);
    }

    logger.info(`Screenshot saved: ${filepath}`);
    return filepath;
  }

  async captureRangeChart() {
    // Capture the range chart/grid
    return await this.captureScreenshot('range_chart', '.range-grid');
  }

  async captureActionFrequencies() {
    // Capture action frequencies (bet/check/fold percentages)
    return await this.captureScreenshot('action_frequencies', '.action-frequencies');
  }

  async captureSizingStrategy() {
    // Capture bet sizing strategy
    return await this.captureScreenshot('sizing_strategy', '.sizing-chart');
  }

  async captureFullSolution() {
    // Capture the complete solution view
    return await this.captureScreenshot('full_solution');
  }

  async extractSolutionData() {
    // Extract text data from the page for card generation
    const data = await this.page.evaluate(() => {
      const result = {
        position: '',
        action: '',
        boardTexture: '',
        potSize: '',
        stackSize: '',
        ranges: {},
        frequencies: {}
      };

      // Extract relevant data from the page
      // This would need to be customized based on actual GTO Wizard DOM structure

      return result;
    });

    return data;
  }

  async cleanup() {
    logger.info('Cleaning up browser resources...');

    if (this.page) {
      await this.page.close();
    }

    if (this.context) {
      await this.context.close();
    }

    if (this.browser) {
      await this.browser.close();
    }

    logger.info('Browser cleanup complete');
  }
}