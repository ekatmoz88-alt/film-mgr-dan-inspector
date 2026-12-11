# FilmMgr DAN Inspector

A small browser-based JavaScript utility for inspecting Film Manager `.dan` text files.

## Features
- Reads UTF-8 and Windows-1251 (CP1251) text.
- Displays sections and key/value parameters.
- Checks basic structure: `[Main]`, `[Films]`, `FilmsCount`, and indexed `N1..Nn` / `H1..Hn` fields.
- Exports parsed parameters as JSON or CSV.
- Keeps the original file unchanged; processing happens locally in the browser.

## Run locally
Open `index.html` in a modern browser. For automated tests use Node.js 20+:

```bash
npm test
npm run check
```

## Format notes
The parser recognizes the observed sections `[Main]`, `[Films]`, `[Modes]`, and `[AngleParams]`. Unknown sections are preserved and reported as informational notes. Decimal values are kept as text; the tool does not convert thicknesses or infer optical calculations.

The observed `Lambdamkm` values are 0 and 1. This inspector flags other values but does not claim to validate the physical meaning of a file.

## Important limitation
This is a structural text inspector, not an official Film Manager validator. A clean result does **not** prove that the original Film Manager application will accept or correctly process the file. The tool does not modify or upload source files.

## License
MIT
