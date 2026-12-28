export const SUITS = ["hearts", "spades", "clubs", "diamonds"];

const defaultRandomInt = (max) => Math.floor(Math.random() * max);

//Deck
export class Deck {
  constructor() {
    this.deck = SUITS.flatMap((suit) => Array.from({ length: 13 }, (_, i) => ({ value: i + 1, suit })));
  }

  //shuffle (Fisher-Yates)
  shuffle(randomInt = defaultRandomInt) {
    for (let i = this.deck.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
    }
    return this;
  }

  getDeck() {
    return this.deck;
  }
}
