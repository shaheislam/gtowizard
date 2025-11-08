import { spawn } from 'child_process';
import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class AnkiIntegration {
  constructor() {
    this.ankiConnectUrl = process.env.ANKI_CONNECT_URL || 'http://localhost:8765';
    this.pythonScript = path.join(__dirname, 'ankiConnector.py');
  }

  /**
   * Test connection to AnkiConnect
   */
  async testConnection() {
    try {
      const response = await axios.post(this.ankiConnectUrl, {
        action: 'version',
        version: 6
      });

      return response.data.result === 6;
    } catch (error) {
      console.error('Failed to connect to AnkiConnect:', error.message);
      return false;
    }
  }

  /**
   * Initialize Anki models/note types
   */
  async initializeModels() {
    return new Promise((resolve, reject) => {
      const pythonProcess = spawn('python3', [this.pythonScript]);

      pythonProcess.stdout.on('data', (data) => {
        console.log(`Anki setup: ${data}`);
      });

      pythonProcess.stderr.on('data', (data) => {
        console.error(`Anki setup error: ${data}`);
      });

      pythonProcess.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Python script exited with code ${code}`));
        }
      });
    });
  }

  /**
   * Create an Anki flashcard
   */
  async createCard(cardData) {
    if (cardData.type === 'preflop') {
      return await this.createPreflopCard(cardData);
    } else if (cardData.type === 'postflop') {
      return await this.createPostflopCard(cardData);
    } else {
      throw new Error(`Unknown card type: ${cardData.type}`);
    }
  }

  /**
   * Create a preflop range card
   */
  async createPreflopCard(data) {
    // Store the image in Anki media folder
    const imageFilename = await this.storeMediaFile(data.imagePath);

    // Prepare note data
    const note = {
      deckName: data.deck || 'GTO Wizard::Preflop Ranges',
      modelName: 'GTO Preflop Range',
      fields: {
        Situation: data.situation,
        Position: data.position,
        Action: data.action,
        StackSize: data.stackSize,
        Question: `What is the optimal range for ${data.position} after ${data.action}?`,
        RangeImage: `<img src="${imageFilename}">`,
        Answer: data.answer,
        Notes: data.notes || ''
      },
      tags: [
        'gto-wizard',
        'preflop',
        `position:${data.position.toLowerCase()}`,
        `stack:${data.stackSize}bb`
      ]
    };

    return await this.addNote(note);
  }

  /**
   * Create a postflop decision card
   */
  async createPostflopCard(data) {
    // Store the image in Anki media folder
    const imageFilename = await this.storeMediaFile(data.imagePath);

    // Prepare note data
    const note = {
      deckName: data.deck || `GTO Wizard::Postflop::${this.capitalizeFirst(data.street)}`,
      modelName: 'GTO Postflop Decision',
      fields: {
        Board: data.board,
        Position: data.position,
        PotSize: data.potSize,
        StackSize: data.stackSize,
        PreviousAction: data.previousAction || '',
        Question: `What is the optimal play on the ${data.street}?`,
        SolutionImage: `<img src="${imageFilename}">`,
        CorrectAction: data.correctAction,
        Frequency: data.frequency,
        Sizing: data.sizing || '',
        Notes: data.notes || ''
      },
      tags: [
        'gto-wizard',
        'postflop',
        data.street,
        `position:${data.position.toLowerCase()}`
      ]
    };

    return await this.addNote(note);
  }

  /**
   * Store a media file in Anki
   */
  async storeMediaFile(filePath) {
    const fileContent = await fs.readFile(filePath);
    const base64Data = fileContent.toString('base64');
    const filename = `gto_${Date.now()}_${path.basename(filePath)}`;

    const response = await axios.post(this.ankiConnectUrl, {
      action: 'storeMediaFile',
      version: 6,
      params: {
        filename: filename,
        data: base64Data
      }
    });

    if (response.data.error) {
      throw new Error(`Failed to store media file: ${response.data.error}`);
    }

    return filename;
  }

  /**
   * Add a note to Anki
   */
  async addNote(note) {
    // First ensure the deck exists
    await this.createDeck(note.deckName);

    const response = await axios.post(this.ankiConnectUrl, {
      action: 'addNote',
      version: 6,
      params: {
        note: note
      }
    });

    if (response.data.error) {
      // If model doesn't exist, create it
      if (response.data.error.includes('model')) {
        await this.initializeModels();
        // Retry adding the note
        return await this.addNote(note);
      }
      throw new Error(`Failed to add note: ${response.data.error}`);
    }

    return response.data.result;
  }

  /**
   * Create a deck if it doesn't exist
   */
  async createDeck(deckName) {
    const response = await axios.post(this.ankiConnectUrl, {
      action: 'createDeck',
      version: 6,
      params: {
        deck: deckName
      }
    });

    if (response.data.error && !response.data.error.includes('already exists')) {
      throw new Error(`Failed to create deck: ${response.data.error}`);
    }
  }

  /**
   * Get list of all decks
   */
  async getDecks() {
    const response = await axios.post(this.ankiConnectUrl, {
      action: 'deckNames',
      version: 6
    });

    if (response.data.error) {
      throw new Error(`Failed to get decks: ${response.data.error}`);
    }

    return response.data.result;
  }

  /**
   * Search for cards
   */
  async findCards(query) {
    const response = await axios.post(this.ankiConnectUrl, {
      action: 'findCards',
      version: 6,
      params: {
        query: query
      }
    });

    if (response.data.error) {
      throw new Error(`Failed to find cards: ${response.data.error}`);
    }

    return response.data.result;
  }

  /**
   * Delete cards by ID
   */
  async deleteCards(cardIds) {
    const response = await axios.post(this.ankiConnectUrl, {
      action: 'deleteNotes',
      version: 6,
      params: {
        notes: cardIds
      }
    });

    if (response.data.error) {
      throw new Error(`Failed to delete cards: ${response.data.error}`);
    }

    return response.data.result;
  }

  /**
   * Helper to capitalize first letter
   */
  capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
}