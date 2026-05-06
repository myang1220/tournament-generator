# Tournament Bracket Generator

A modern, interactive tournament bracket generator supporting both single and double elimination formats.

## Features

- **Single & Double Elimination**: Choose between tournament formats
- **Smart Play-ins**: Automatically generates play-in rounds for optimal bracket sizing
- **Randomized Seeding**: Teams are shuffled before bracket placement
- **Interactive Winner Selection**: Click to select match winners and progress through rounds
- **Professional Design**: Clean, modern UI with smooth animations and connector lines
- **Responsive Layout**: Brackets scroll horizontally and vertically as needed

## How to Use

1. **Choose Format**: Select Single or Double Elimination
2. **Enter Teams**: Add team/player names (one per line)
3. **Generate Bracket**: Click "Generate Bracket" to create the tournament
4. **Select Winners**: Click on team names to choose match winners
5. **Progress Tournament**: Winners automatically advance through rounds

## Tournament Structure

### Single Elimination
- Teams are eliminated after one loss
- Play-in rounds reduce field to nearest power of 2
- Winner progresses through each round until champion is crowned

### Double Elimination
- Teams have two chances (winners and losers brackets)
- Losers bracket gives eliminated teams a second chance
- Grand Final between winners and losers bracket champions
- Reset Final if losers bracket champion wins Grand Final

## Technical Details

- Pure HTML, CSS, and JavaScript (no dependencies)
- SVG connector lines show bracket progression
- Responsive design works on desktop and mobile
- Proper double elimination bracket structure with alternating rounds

## Live Demo

Visit the live site: [Tournament Generator](https://myang1220.github.io/tournament-generator/)

## Development

To run locally:
1. Clone this repository
2. Open `index.html` in your browser
3. Start generating tournaments!

## Contributing

Feel free to submit issues or pull requests to improve the tournament generator.