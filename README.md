# FilmMgr DAN Inspector

A small browser-based JavaScript utility for inspecting Film Manager `.dan` text files.

## Features
- Detects and decodes UTF-8 and Windows-1251 (CP1251) input; both paths have automated tests.
- Displays sections and key/value parameters.
- Checks basic structure: `[Main]`, `[Films]`, `FilmsCount`, and indexed film fields.
- Checks `N1..Nn` only when `Films.Equivalent=1`; checks `H1..Hn` for each declared film.
- Preserves unknown sections (for example, `[Reper]`) without interpreting their meaning.
- Exports parsed parameters as JSON or CSV.
- Keeps the original file unchanged; processing happens locally in the browser.

## Run locally
Open `index.html` in a modern browser. For automated tests use Node.js 20+:

```bash
npm test
npm run check
```

## Format notes
The parser recognizes the observed sections `[Main]`, `[Films]`, `[Modes]`, and `[AngleParams]`. Other sections are retained and reported as informational notes. Decimal values are kept as text; the tool does not convert thicknesses or infer optical calculations.

In the observed format, `Films.Equivalent=1` is the mode in which indexed numeric refractive-index fields `N1..Nn` are expected. When `Equivalent=0`, the inspector does not require those fields. This is a structural rule based on observed files, not a complete specification of every Film Manager version.

An empty `[Main] Comment` is treated as informational, not as a structural warning. The observed `Lambdamkm` values are 0 and 1; other values are flagged for review.

## Important limitation
This is a structural text inspector, not an official Film Manager validator. A clean result does **not** prove that the original Film Manager application will accept or correctly process the file. The tool does not modify or upload source files.

## License
MIT
