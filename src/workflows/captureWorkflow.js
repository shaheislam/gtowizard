import path from 'path';
import fs from 'fs/promises';

export class CaptureWorkflow {
  constructor({ automation, scenarioManager, ankiIntegration, logger }) {
    this.automation = automation;
    this.scenarioManager = scenarioManager;
    this.ankiIntegration = ankiIntegration;
    this.logger = logger;

    this.stats = {
      total: 0,
      successful: 0,
      failed: 0,
      skipped: 0
    };
  }

  async processScenarios(scenarios, options = {}) {
    const results = [];
    this.stats.total = scenarios.length;

    this.logger.info(`Starting to process ${scenarios.length} scenarios`);

    for (let i = 0; i < scenarios.length; i++) {
      const scenario = scenarios[i];
      this.logger.info(`Processing scenario ${i + 1}/${scenarios.length}: ${scenario.name}`);

      try {
        const result = await this.processScenario(scenario, options);
        results.push(result);

        if (result.success) {
          this.stats.successful++;
        } else {
          this.stats.failed++;
        }

        // Add a delay between scenarios to avoid overwhelming the server
        if (i < scenarios.length - 1) {
          await this.delay(2000);
        }

      } catch (error) {
        this.logger.error(`Failed to process scenario ${scenario.name}:`, error);
        results.push({
          scenario,
          success: false,
          error: error.message
        });
        this.stats.failed++;
      }
    }

    this.logStats();
    return results;
  }

  async processScenario(scenario, options = {}) {
    const result = {
      scenario,
      success: false,
      screenshots: [],
      cardId: null,
      error: null
    };

    try {
      // Navigate to the scenario
      await this.automation.navigateToScenario(scenario);

      // Wait for page to stabilize
      await this.delay(scenario.capture?.waitTime || 2000);

      // Capture screenshots
      const screenshots = await this.captureScenarioScreenshots(scenario);
      result.screenshots = screenshots;

      // Extract solution data
      const solutionData = await this.automation.extractSolutionData();

      // Create Anki card if not in dry-run mode
      if (!options.dryRun) {
        const cardId = await this.createAnkiCard(
          scenario,
          screenshots,
          solutionData,
          options.targetDeck
        );
        result.cardId = cardId;
      }

      result.success = true;
      this.logger.info(`Successfully processed scenario: ${scenario.name}`);

    } catch (error) {
      result.error = error.message;
      this.logger.error(`Error processing scenario ${scenario.name}:`, error);
    }

    return result;
  }

  async captureScenarioScreenshots(scenario) {
    const screenshots = [];

    // Capture main solution view
    const mainScreenshot = await this.automation.captureFullSolution();
    screenshots.push({
      type: 'main',
      path: mainScreenshot
    });

    // Capture specific elements if defined
    if (scenario.capture?.elements) {
      for (const element of scenario.capture.elements) {
        try {
          const screenshot = await this.automation.captureScreenshot(
            `${scenario.id}_${element.replace(/[^a-z0-9]/gi, '_')}`,
            element
          );
          screenshots.push({
            type: element,
            path: screenshot
          });
        } catch (error) {
          this.logger.warn(`Failed to capture element ${element}:`, error.message);
        }
      }
    }

    // Capture specialized views based on scenario type
    if (scenario.type === 'preflop') {
      const rangeChart = await this.automation.captureRangeChart();
      screenshots.push({
        type: 'range_chart',
        path: rangeChart
      });
    } else {
      // Postflop scenarios
      const frequencies = await this.automation.captureActionFrequencies();
      screenshots.push({
        type: 'action_frequencies',
        path: frequencies
      });

      const sizing = await this.automation.captureSizingStrategy();
      screenshots.push({
        type: 'sizing_strategy',
        path: sizing
      });
    }

    return screenshots;
  }

  async createAnkiCard(scenario, screenshots, solutionData, targetDeck) {
    // Find the main screenshot for the card
    const mainScreenshot = screenshots.find(s => s.type === 'main')?.path;

    if (!mainScreenshot) {
      throw new Error('No main screenshot available for Anki card');
    }

    // Prepare card data based on scenario type
    let cardData;

    if (scenario.type === 'preflop') {
      cardData = {
        type: 'preflop',
        situation: scenario.description,
        position: scenario.navigation.position,
        action: scenario.navigation.action,
        stackSize: scenario.navigation.stackSize.toString(),
        imagePath: mainScreenshot,
        answer: solutionData.answer || 'See range chart',
        notes: this.generateNotes(solutionData)
      };
    } else {
      // Postflop card
      cardData = {
        type: 'postflop',
        board: scenario.navigation.board,
        street: scenario.type,
        position: scenario.navigation.position,
        potSize: scenario.navigation.potSize.toString(),
        stackSize: scenario.navigation.stackSize.toString(),
        imagePath: mainScreenshot,
        correctAction: solutionData.action || 'Check solution',
        frequency: solutionData.frequency || 'N/A',
        sizing: solutionData.sizing || '',
        previousAction: scenario.navigation.previousAction || '',
        notes: this.generateNotes(solutionData)
      };
    }

    // Use target deck if specified
    if (targetDeck) {
      cardData.deck = targetDeck;
    }

    // Create the card via Anki integration
    return await this.ankiIntegration.createCard(cardData);
  }

  generateNotes(solutionData) {
    const notes = [];

    if (solutionData.ev) {
      notes.push(`EV: ${solutionData.ev}`);
    }

    if (solutionData.explanation) {
      notes.push(solutionData.explanation);
    }

    if (solutionData.alternatives) {
      notes.push(`Alternatives: ${solutionData.alternatives.join(', ')}`);
    }

    return notes.join(' | ');
  }

  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  logStats() {
    this.logger.info('Capture workflow statistics:');
    this.logger.info(`  Total scenarios: ${this.stats.total}`);
    this.logger.info(`  Successful: ${this.stats.successful}`);
    this.logger.info(`  Failed: ${this.stats.failed}`);
    this.logger.info(`  Skipped: ${this.stats.skipped}`);
  }
}