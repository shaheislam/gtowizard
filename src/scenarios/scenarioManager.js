import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class ScenarioManager {
  constructor() {
    this.scenariosPath = path.join(__dirname, '../../config/scenarios.json');
    this.scenarios = null;
  }

  async loadScenarios(mode = 'both', count = null) {
    if (!this.scenarios) {
      await this.loadFromFile();
    }

    let filtered = this.scenarios;

    // Filter by mode
    if (mode === 'preflop') {
      filtered = filtered.filter(s => s.type === 'preflop');
    } else if (mode === 'postflop') {
      filtered = filtered.filter(s => ['flop', 'turn', 'river'].includes(s.type));
    }

    // Limit count if specified
    if (count && count > 0) {
      filtered = filtered.slice(0, count);
    }

    return filtered;
  }

  async loadFromFile() {
    try {
      const data = await fs.readFile(this.scenariosPath, 'utf-8');
      this.scenarios = JSON.parse(data).scenarios;
    } catch (error) {
      // If file doesn't exist, create with default scenarios
      this.scenarios = this.getDefaultScenarios();
      await this.saveToFile();
    }
  }

  async saveToFile() {
    const dir = path.dirname(this.scenariosPath);
    await fs.mkdir(dir, { recursive: true });

    const data = {
      version: '1.0',
      lastUpdated: new Date().toISOString(),
      scenarios: this.scenarios
    };

    await fs.writeFile(
      this.scenariosPath,
      JSON.stringify(data, null, 2)
    );
  }

  async getAllScenarios() {
    if (!this.scenarios) {
      await this.loadFromFile();
    }
    return this.scenarios;
  }

  async addScenario(scenario) {
    if (!this.scenarios) {
      await this.loadFromFile();
    }

    const newScenario = {
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      ...scenario
    };

    this.scenarios.push(newScenario);
    await this.saveToFile();

    return newScenario;
  }

  getDefaultScenarios() {
    return [
      // Preflop scenarios
      {
        id: 'pf_btn_rfi',
        name: 'BTN RFI Range',
        type: 'preflop',
        description: 'Button opening range with no action before',
        navigation: {
          gameType: 'cash',
          stackSize: 100,
          position: 'BTN',
          action: 'RFI',
          opponents: []
        },
        capture: {
          elements: ['.range-grid', '.action-frequencies'],
          waitTime: 2000
        }
      },
      {
        id: 'pf_bb_vs_btn',
        name: 'BB Defense vs BTN',
        type: 'preflop',
        description: 'Big blind defense range against button open',
        navigation: {
          gameType: 'cash',
          stackSize: 100,
          position: 'BB',
          action: 'defend',
          opponents: ['BTN_open']
        },
        capture: {
          elements: ['.range-grid', '.action-frequencies'],
          waitTime: 2000
        }
      },
      {
        id: 'pf_sb_3bet',
        name: 'SB 3-Bet vs CO',
        type: 'preflop',
        description: 'Small blind 3-betting range against cutoff open',
        navigation: {
          gameType: 'cash',
          stackSize: 100,
          position: 'SB',
          action: '3bet',
          opponents: ['CO_open']
        },
        capture: {
          elements: ['.range-grid', '.action-frequencies'],
          waitTime: 2000
        }
      },

      // Flop scenarios
      {
        id: 'flop_cbet_ip',
        name: 'C-Bet IP on Dry Flop',
        type: 'flop',
        description: 'Continuation betting in position on A72 rainbow',
        navigation: {
          board: 'As 7h 2c',
          position: 'BTN',
          potSize: 7.5,
          stackSize: 96.5,
          previousAction: 'PFR',
          situation: 'single_raised_pot'
        },
        capture: {
          elements: ['.solution-grid', '.sizing-chart', '.action-frequencies'],
          waitTime: 3000
        }
      },
      {
        id: 'flop_check_raise_oop',
        name: 'Check-Raise OOP Wet Flop',
        type: 'flop',
        description: 'Check-raising out of position on 9d8d6s',
        navigation: {
          board: '9d 8d 6s',
          position: 'BB',
          potSize: 8,
          stackSize: 96,
          previousAction: 'check_cbet',
          situation: 'single_raised_pot'
        },
        capture: {
          elements: ['.solution-grid', '.sizing-chart', '.action-frequencies'],
          waitTime: 3000
        }
      },

      // Turn scenarios
      {
        id: 'turn_barrel',
        name: 'Turn Barrel Decision',
        type: 'turn',
        description: 'Double barrel decision on turn',
        navigation: {
          board: 'Ks Qh 4c 7d',
          position: 'CO',
          potSize: 18,
          stackSize: 89,
          previousAction: 'cbet_call',
          situation: 'single_raised_pot'
        },
        capture: {
          elements: ['.solution-grid', '.sizing-chart', '.action-frequencies'],
          waitTime: 3000
        }
      },
      {
        id: 'turn_probe',
        name: 'Turn Probe Bet',
        type: 'turn',
        description: 'Probe betting on turn after flop checks through',
        navigation: {
          board: 'Jh Tc 5s 2h',
          position: 'BB',
          potSize: 8,
          stackSize: 96,
          previousAction: 'check_check',
          situation: 'single_raised_pot'
        },
        capture: {
          elements: ['.solution-grid', '.sizing-chart', '.action-frequencies'],
          waitTime: 3000
        }
      },

      // River scenarios
      {
        id: 'river_value_bet',
        name: 'River Value Bet Sizing',
        type: 'river',
        description: 'River value betting decision and sizing',
        navigation: {
          board: 'Ah Kd 7c 3s 2c',
          position: 'BTN',
          potSize: 38,
          stackSize: 78,
          previousAction: 'bet_call_bet_call',
          situation: 'single_raised_pot'
        },
        capture: {
          elements: ['.solution-grid', '.sizing-chart', '.action-frequencies'],
          waitTime: 3000
        }
      },
      {
        id: 'river_bluff_catch',
        name: 'River Bluff Catching',
        type: 'river',
        description: 'Deciding whether to call river bet',
        navigation: {
          board: 'Qc Js 8h 4d 9s',
          position: 'BB',
          potSize: 45,
          stackSize: 73,
          previousAction: 'check_bet',
          situation: 'single_raised_pot'
        },
        capture: {
          elements: ['.solution-grid', '.action-frequencies'],
          waitTime: 3000
        }
      }
    ];
  }
}