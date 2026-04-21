# Turing Machine Explorer

An interactive browser-based Turing machine playground built with vanilla JavaScript.

## What is included

- `index.html` — main explorer with tape visualization, rule editing, and preset examples
- `transition-rules.html` — standalone transition rule editor with import/export and preview highlighting
- `turing-machine.js` — core machine logic and UI controller
- `transition-rules.js` — shared preset helpers used by both pages
- `style.css` — shared application styles
- `transition-rules.css` — styles for the standalone editor

## Built-in examples

- Binary Increment
- Palindrome Detector
- Unary Addition
- String Doubler

## Running the app

Open `index.html` in a browser. No build step is required.

## Transition rules

`transition-rules.js` is shared by the main simulator and the standalone editor. The simulator uses it for importing and exporting rule sets, while the editor uses it to parse, normalize, and render presets.

## Export note

Export always serializes the machine's current tape and state. If you run a preset and then export it, the JSON will reflect the post-run tape, not the original sample tape. That is expected behavior.

## Transition rule format

The editor works with JSON presets like this:

```json
{
  "name": "Binary Increment",
  "description": "Increment a binary number by one.",
  "tape": ["1", "0", "1", "B"],
  "initialState": "q0",
  "haltingStates": ["q_halt"],
  "transitions": {
    "q0,0": { "nextState": "q0", "writeSymbol": "0", "direction": "R" },
    "q0,1": { "nextState": "q0", "writeSymbol": "1", "direction": "R" }
  }
}
```
