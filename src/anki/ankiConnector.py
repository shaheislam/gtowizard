#!/usr/bin/env python3
"""
Anki connector for creating flashcards from GTO Wizard screenshots.
Uses AnkiConnect API to communicate with Anki desktop application.
"""

import json
import requests
import base64
import os
from pathlib import Path
from typing import Dict, List, Optional, Any
from datetime import datetime


class AnkiConnector:
    """Handles connection and card creation with Anki via AnkiConnect."""

    def __init__(self, url: str = "http://localhost:8765"):
        """
        Initialize the Anki connector.

        Args:
            url: AnkiConnect API URL (default: http://localhost:8765)
        """
        self.url = url
        self.version = 6  # AnkiConnect API version

    def _invoke(self, action: str, params: Optional[Dict] = None) -> Any:
        """
        Invoke an AnkiConnect API action.

        Args:
            action: The action to perform
            params: Parameters for the action

        Returns:
            The result from AnkiConnect

        Raises:
            Exception: If the API call fails
        """
        request_json = json.dumps({
            'action': action,
            'version': self.version,
            'params': params or {}
        })

        response = requests.post(self.url, data=request_json)
        response.raise_for_status()

        result = response.json()
        if result.get('error'):
            raise Exception(f"AnkiConnect error: {result['error']}")

        return result.get('result')

    def test_connection(self) -> bool:
        """Test if AnkiConnect is running and accessible."""
        try:
            result = self._invoke('version')
            return result == self.version
        except:
            return False

    def create_deck(self, deck_name: str) -> None:
        """
        Create a new deck if it doesn't exist.

        Args:
            deck_name: Name of the deck to create
        """
        self._invoke('createDeck', {'deck': deck_name})

    def get_deck_names(self) -> List[str]:
        """Get list of all deck names."""
        return self._invoke('deckNames')

    def store_media_file(self, filename: str, data: bytes) -> str:
        """
        Store a media file in Anki's media folder.

        Args:
            filename: Name for the media file
            data: Binary data of the file

        Returns:
            The filename as stored in Anki
        """
        encoded_data = base64.b64encode(data).decode('utf-8')
        result = self._invoke('storeMediaFile', {
            'filename': filename,
            'data': encoded_data
        })
        return filename

    def add_note(
        self,
        deck_name: str,
        model_name: str,
        fields: Dict[str, str],
        tags: List[str] = None,
        audio: List[Dict] = None,
        picture: List[Dict] = None
    ) -> int:
        """
        Add a new note (flashcard) to Anki.

        Args:
            deck_name: Target deck name
            model_name: Note type/model name
            fields: Field values for the note
            tags: Optional tags for the note
            audio: Optional audio files
            picture: Optional picture files

        Returns:
            The note ID
        """
        params = {
            'note': {
                'deckName': deck_name,
                'modelName': model_name,
                'fields': fields,
                'tags': tags or [],
                'audio': audio or [],
                'picture': picture or []
            }
        }

        return self._invoke('addNote', params)

    def create_model(self, model_name: str, fields: List[str], templates: List[Dict]) -> None:
        """
        Create a custom note type/model.

        Args:
            model_name: Name for the model
            fields: List of field names
            templates: List of card templates
        """
        params = {
            'modelName': model_name,
            'inOrderFields': fields,
            'cardTemplates': templates,
            'css': self._get_default_css()
        }

        self._invoke('createModel', params)

    def _get_default_css(self) -> str:
        """Get default CSS for GTO Wizard cards."""
        return """
        .card {
            font-family: arial;
            font-size: 20px;
            text-align: center;
            color: #333;
            background-color: white;
        }

        .situation {
            font-size: 18px;
            color: #666;
            margin-bottom: 20px;
        }

        .question {
            font-size: 24px;
            font-weight: bold;
            margin: 20px 0;
        }

        .answer {
            margin-top: 20px;
        }

        img {
            max-width: 100%;
            height: auto;
            border: 1px solid #ddd;
            border-radius: 4px;
            margin: 10px 0;
        }

        .position { color: #2e7d32; font-weight: bold; }
        .action { color: #1976d2; font-weight: bold; }
        .pot-size { color: #f57c00; }
        .stack-size { color: #7b1fa2; }
        """

    def setup_gto_models(self):
        """Set up the note types for GTO Wizard flashcards."""

        # Preflop Range Model
        self.create_model(
            model_name="GTO Preflop Range",
            fields=[
                "Situation",
                "Position",
                "Action",
                "StackSize",
                "Question",
                "RangeImage",
                "Answer",
                "Notes"
            ],
            templates=[
                {
                    "name": "Card 1",
                    "qfmt": """
                        <div class="situation">{{Situation}}</div>
                        <div class="question">{{Question}}</div>
                        <div>
                            Position: <span class="position">{{Position}}</span><br>
                            Stack: <span class="stack-size">{{StackSize}}</span> BB
                        </div>
                    """,
                    "afmt": """
                        {{FrontSide}}
                        <hr id="answer">
                        <div class="answer">
                            {{RangeImage}}
                            <div class="action">{{Answer}}</div>
                            {{#Notes}}<div class="notes">{{Notes}}</div>{{/Notes}}
                        </div>
                    """
                }
            ]
        )

        # Postflop Decision Model
        self.create_model(
            model_name="GTO Postflop Decision",
            fields=[
                "Board",
                "Position",
                "PotSize",
                "StackSize",
                "PreviousAction",
                "Question",
                "SolutionImage",
                "CorrectAction",
                "Frequency",
                "Sizing",
                "Notes"
            ],
            templates=[
                {
                    "name": "Card 1",
                    "qfmt": """
                        <div class="board">Board: {{Board}}</div>
                        <div class="question">{{Question}}</div>
                        <div>
                            Position: <span class="position">{{Position}}</span><br>
                            Pot: <span class="pot-size">{{PotSize}}</span> BB<br>
                            Stack: <span class="stack-size">{{StackSize}}</span> BB<br>
                            {{#PreviousAction}}Previous: {{PreviousAction}}{{/PreviousAction}}
                        </div>
                    """,
                    "afmt": """
                        {{FrontSide}}
                        <hr id="answer">
                        <div class="answer">
                            {{SolutionImage}}
                            <div class="action">{{CorrectAction}}</div>
                            <div>Frequency: {{Frequency}}%</div>
                            {{#Sizing}}<div>Sizing: {{Sizing}}</div>{{/Sizing}}
                            {{#Notes}}<div class="notes">{{Notes}}</div>{{/Notes}}
                        </div>
                    """
                }
            ]
        )


class AnkiCardGenerator:
    """Generate Anki flashcards from GTO Wizard data."""

    def __init__(self, connector: AnkiConnector):
        """
        Initialize the card generator.

        Args:
            connector: AnkiConnector instance
        """
        self.connector = connector
        self.decks = {
            'preflop': 'GTO Wizard::Preflop Ranges',
            'flop': 'GTO Wizard::Postflop::Flop',
            'turn': 'GTO Wizard::Postflop::Turn',
            'river': 'GTO Wizard::Postflop::River'
        }

        # Create decks if they don't exist
        for deck in self.decks.values():
            self.connector.create_deck(deck)

    def create_preflop_card(
        self,
        situation: str,
        position: str,
        action: str,
        stack_size: str,
        image_path: str,
        answer: str,
        notes: str = ""
    ) -> int:
        """
        Create a preflop range flashcard.

        Args:
            situation: Description of the situation
            position: Player position
            action: Previous action
            stack_size: Stack size in BB
            image_path: Path to range chart image
            answer: Correct action/range
            notes: Optional notes

        Returns:
            The created note ID
        """
        # Read and store the image
        with open(image_path, 'rb') as f:
            image_data = f.read()

        image_filename = f"preflop_{position}_{datetime.now().timestamp()}.png"
        self.connector.store_media_file(image_filename, image_data)

        # Create the flashcard
        fields = {
            "Situation": situation,
            "Position": position,
            "Action": action,
            "StackSize": stack_size,
            "Question": f"What is the optimal range for {position} after {action}?",
            "RangeImage": f'<img src="{image_filename}">',
            "Answer": answer,
            "Notes": notes
        }

        tags = [
            "gto-wizard",
            "preflop",
            f"position:{position.lower().replace(' ', '-')}",
            f"stack:{stack_size}bb"
        ]

        return self.connector.add_note(
            deck_name=self.decks['preflop'],
            model_name="GTO Preflop Range",
            fields=fields,
            tags=tags
        )

    def create_postflop_card(
        self,
        board: str,
        street: str,
        position: str,
        pot_size: str,
        stack_size: str,
        image_path: str,
        correct_action: str,
        frequency: str,
        sizing: str = "",
        previous_action: str = "",
        notes: str = ""
    ) -> int:
        """
        Create a postflop decision flashcard.

        Args:
            board: Board cards
            street: flop/turn/river
            position: Player position
            pot_size: Pot size in BB
            stack_size: Stack size in BB
            image_path: Path to solution image
            correct_action: The correct action
            frequency: Frequency percentage
            sizing: Bet sizing if applicable
            previous_action: Previous action in hand
            notes: Optional notes

        Returns:
            The created note ID
        """
        # Read and store the image
        with open(image_path, 'rb') as f:
            image_data = f.read()

        image_filename = f"{street}_{board.replace(' ', '')}_{datetime.now().timestamp()}.png"
        self.connector.store_media_file(image_filename, image_data)

        # Create the flashcard
        fields = {
            "Board": board,
            "Position": position,
            "PotSize": pot_size,
            "StackSize": stack_size,
            "PreviousAction": previous_action,
            "Question": f"What is the optimal play on the {street}?",
            "SolutionImage": f'<img src="{image_filename}">',
            "CorrectAction": correct_action,
            "Frequency": frequency,
            "Sizing": sizing,
            "Notes": notes
        }

        tags = [
            "gto-wizard",
            "postflop",
            street,
            f"position:{position.lower().replace(' ', '-')}"
        ]

        deck_name = self.decks.get(street, self.decks['flop'])

        return self.connector.add_note(
            deck_name=deck_name,
            model_name="GTO Postflop Decision",
            fields=fields,
            tags=tags
        )


if __name__ == "__main__":
    # Test the connection
    connector = AnkiConnector()

    if connector.test_connection():
        print("Successfully connected to AnkiConnect!")

        # Set up models
        connector.setup_gto_models()
        print("GTO models created successfully!")

        # List available decks
        decks = connector.get_deck_names()
        print(f"Available decks: {decks}")
    else:
        print("Failed to connect to AnkiConnect. Make sure Anki is running with AnkiConnect installed.")