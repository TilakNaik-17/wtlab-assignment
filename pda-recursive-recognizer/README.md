# PDA-Lab: Recursive Structure Recognition Using Pushdown Automata

**Theory of Computation — Assignment 2 (Group of 2 Students)**  
**Platform:** Pure HTML5, CSS3, and ES6 JavaScript (zero external libraries, non-JFLAP, offline-ready)

## Quick Start

1. Open [index.html](file:///c:/Users/ntila/Downloads/wt-lab%20assignment/pda-recursive-recognizer/index.html) directly in any modern web browser (Chrome, Edge, Firefox).
2. Choose one of the 5 language profiles:
   - **Nested Brackets** (`(), {}, []`) — DPDA (with optional code mode to ignore non-bracket characters)
   - **Arithmetic Expressions** — DPDA (Regex Lexer → 3-state PDA + AST)
   - **HTML / XML Tags** — DPDA (tag matcher with attributes, self-closing tags & text nodes)
   - **Balanced `aⁿbⁿ` (`n ≥ 1`)** — DPDA
   - **Even Palindrome `wwᴿ`** — **NPDA** (BFS branching explorer!)
3. Type any string or click a sample chip, press **Analyze**, and step through using **Play/Pause**, **Prev/Next**, keyboard shortcuts (`Space`, `←`, `→`, `Home`, `End`), or by clicking any row in the Execution Trace.
4. Open **Test Suite** → click **Run All Tests** to verify 37 curated valid, invalid, and edge-case inputs against the live PDA engine.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Application layout (Simulator, Formal Model & CFG, Test Suite, Docs & Viva Guide) |
| `css/style.css` | Light-mode responsive UI styles and stack/tape animations |
| `js/tokenizers.js` | Regex/FA-based lexical scanners for each language profile |
| `js/pda-definitions.js` | Formal 7-tuple definitions `M = (Q, Σ, Γ, δ, q₀, Z₀, F)`, CFGs, transition rules & SVG graph coordinates |
| `js/pda-engine.js` | DPDA & NPDA (BFS) simulation engine, parse tree builder, and CFG leftmost derivation generator |
| `js/test-cases.js` | 37 curated test cases across all 5 language profiles |
| `js/visualizers.js` | SVG state diagram, input tape, animated LIFO stack, and SVG parse tree renderers |
| `js/app.js` | UI state controller, playback timer, keyboard shortcuts, and test runner |
| `PROJECT_REPORT.md` | Academic report accurately documenting the implementation |
