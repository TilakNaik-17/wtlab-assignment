# Project Report: Recursive Structure Recognition Using Pushdown Automata (PDA-Lab)

**Course:** Theory of Computation (TOC) — Assignment 2  
**Team Size:** Group of 2 Students  
**Team Members:**
- Member 1: `[Name / Roll Number]` — Formal models, DPDA/NPDA engine, CFG derivation
- Member 2: `[Name / Roll Number]` — Regex tokenization, SVG visualizations, test suite & documentation  
*(Note: Both members understand and are jointly responsible for the complete codebase and TOC concepts.)*

**Tool / Platform:** Custom Web Application using pure HTML5, CSS3, and ES6 JavaScript (No JFLAP, no external frameworks, runs offline in any browser).

---

## 1. Abstract

This project presents **PDA-Lab**, an interactive web-based simulator and analyzer for **Recursive Structure Recognition Using Pushdown Automata (PDA)**. Real-world languages—such as nested brackets in source code, parenthesized arithmetic expressions, and hierarchical HTML/XML documents—contain unbounded recursive nesting that cannot be recognized by Finite Automata or pure Regular Expressions. PDA-Lab implements a genuine **two-stage compiler-style pipeline**: a **Regular Expression / Finite Automaton lexical scanner** (Chomsky Type 3) feeding five formally specified **Pushdown Automata** (Chomsky Type 2), covering both **Deterministic PDAs (DPDA)** and a **Non-deterministic PDA (NPDA)**. Every step produces an exact **Instantaneous Description (ID)**, highlights the active state and transition rule, animates the LIFO stack, and reconstructs both the **recursive parse/nesting tree** and the **CFG derivation** for accepted strings.

---

## 2. Problem Statement & Objectives

### Problem Statement
Finite Automata (DFA/NFA) possess only a finite number of states and therefore cannot maintain unbounded nesting counts (proven via the Pumping Lemma for Regular Languages). Consequently, pure regular expressions fail when validating arbitrarily nested structures such as:
- Crossed or unbalanced brackets: `([)]`, `((()`
- Nested arithmetic expressions with operator syntax constraints: `((a + b) * -3) / (c - 1)`
- Hierarchical HTML/XML markup: `<div><p>Hello<br/></p></div>` vs. `<div><p>Crossed</div></p>`
- Textbook non-regular context-free languages: `aⁿbⁿ` (`n ≥ 1`) and even palindromes `wwᴿ`

### Objectives
1. Implement genuine formal Pushdown Automata `M = (Q, Σ, Γ, δ, q₀, Z₀, F)` in JavaScript—not merely UI mockups.
2. Demonstrate the Chomsky Hierarchy in practice by pairing **Type 3 Regex tokenization** with **Type 2 PDA stack parsing**.
3. Contrast **DPDA** execution (linear deterministic parsing) with **NPDA** execution (non-deterministic `ε`-guessing simulated via BFS).
4. Provide transparent, step-by-step visualization of **Instantaneous Descriptions**, **LIFO stack operations**, **state transition diagrams**, **parse/nesting trees**, and **CFG derivations**.
5. Validate correctness with a repeatable, automated test suite covering valid, invalid, and boundary inputs.

---

## 3. Theoretical Background (TOC Concepts Implemented)

### Formal 7-Tuple Definition
Every machine in PDA-Lab is formally specified as:

$$M = (Q, \Sigma, \Gamma, \delta, q_0, Z_0, F)$$

where `Q` is the finite set of states, `Σ` is the input alphabet, `Γ` is the stack alphabet, `δ` is the transition relation, `q₀ ∈ Q` is the start state, `Z₀ ∈ Γ` is the bottom-of-stack sentinel, and `F ⊆ Q` is the set of accepting states.

### Acceptance Mode
All five machines use **Acceptance by Final State (`F`)** with bottom-sentinel verification: the machine transitions to `q_accept ∈ F` via an `ε`-transition only when **all input is consumed** and the stack top has returned to **`Z₀`**. This ensures every pushed symbol was cleanly matched and popped.

### DPDA vs. NPDA Power
- **Nested Brackets**, **Arithmetic Expressions**, **HTML/XML Tags**, and **`aⁿbⁿ`** have deterministic decision points and are recognized by **DPDAs** in `O(n)` time.
- **Even Palindromes (`wwᴿ`)** contain no explicit midpoint marker. No DPDA can recognize `{wwᴿ}`; it requires an **NPDA** with an `ε`-transition `δ(q₀, ε, X) = (q₁, X)` that non-deterministically guesses the midpoint.

---

## 4. Formal Specifications of the 5 Implemented Machines

### 4.1 Nested Brackets (DPDA)
- `Q = {q₀, q_accept}`, `Σ = {(, ), {, }, [, ]}`, `Γ = {Z₀, (, {, [}`, `q₀ = q₀`, `Z₀ = Z₀`, `F = {q_accept}`
- **CFG:** `S → (S)S | {S}S | [S]S | ε`
- **Rules:** `B1` pushes opening bracket; `B2–B4` pop matching closing bracket; `B5` accepts on `(ε, Z₀)`.
- **Code Mode:** Optional toggle lets the Regex lexer skip non-delimiter characters so real expressions like `{a + (b * [c - d])}` can be validated directly.

### 4.2 Recursive Arithmetic Expressions (DPDA)
- `Q = {q_exp, q_op, q_accept}`, `Σ = {num, id, +, -, *, /, ^, (, )}`, `Γ = {Z₀, (}`, `q₀ = q_exp`, `F = {q_accept}`
- **CFG:** `E → E+T | E-T | T`, `T → T*F | T/F | F`, `F → -F | P`, `P → A^P | A`, `A → (E) | id | num`
- **Rules:** `E1` pushes `(`; `E2` shifts operand (`q_exp → q_op`); `E3` accepts unary `-`; `E4` shifts binary operator (`q_op → q_exp`); `E5` pops matching `(` on `)`; `E6` accepts on `(q_op, ε, Z₀)`.

### 4.3 Nested HTML/XML Tags (DPDA)
- `Q = {q₀, q_accept}`, `Σ = {<tag>, </tag>, <tag/>, text}`, `Γ = {Z₀} ∪ TagNames`, `q₀ = q₀`, `F = {q_accept}`
- **CFG:** `Doc → Node Doc | ε`, `Node → <tag> Doc </tag> | <tag/> | text`
- **Rules:** `H1` pushes opening tag name (lowercase-normalized, stripping attributes); `H2` matches closing tag against stack top; `H3` keeps stack unchanged for self-closing tags; `H4` keeps stack unchanged for text nodes; `H5` accepts on `(ε, Z₀)`.

### 4.4 Balanced Language `aⁿbⁿ`, `n ≥ 1` (DPDA)
- `Q = {q₀, q₁, q_accept}`, `Σ = {a, b}`, `Γ = {Z₀, A}`, `q₀ = q₀`, `F = {q_accept}`
- **CFG:** `S → a S b | a b`
- **Rules:** `A1` pushes `A` for each `a`; `A2` transitions `q₀ → q₁` on first `b` and pops `A`; `A3` pops `A` for subsequent `b`s; `A4` accepts on `(q₁, ε, Z₀)`.

### 4.5 Even Palindrome `wwᴿ` over `{a, b}` (NPDA)
- `Q = {q₀, q₁, q_accept}`, `Σ = {a, b}`, `Γ = {Z₀, A, B}`, `q₀ = q₀`, `F = {q_accept}`
- **CFG:** `S → a S a | b S b | ε`
- **Rules:** `P1/P2` push `A`/`B` in `q₀`; `P3` performs the **non-deterministic `ε`-guess** `δ(q₀, ε, X) = (q₁, X)`; `P4/P5` match and pop in `q₁`; `P6` accepts on `(q₁, ε, Z₀)`.

---

## 5. System Architecture & Actual Code Structure

```
Raw Input → Regex Lexer (js/tokenizers.js) → PDA Engine (js/pda-engine.js) → Visualizers (js/visualizers.js)
```

| File | Actual Responsibility |
| --- | --- |
| `index.html` | Semantic SPA layout with 4 tabs: Simulator, Formal Model & CFG, Test Suite, Docs & Viva Guide |
| `css/style.css` | Light-mode responsive design system, stack pop/push animations, tape pointer, and SVG graph styles |
| `js/tokenizers.js` | Five lexical scanners (`tokenizeBrackets`, `tokenizeArithmetic`, `tokenizeHtml`, `tokenizeAB`) with error reporting |
| `js/pda-definitions.js` | Complete formal 7-tuple objects, CFG strings, rule tables, sample inputs, FA-failure notes, and SVG coordinates |
| `js/pda-engine.js` | `runBrackets`, `runArithmetic`, `runHtml`, `runAnBn`, `runPalindromeNPDA` (BFS), parse tree builders, and CFG derivation builders |
| `js/test-cases.js` | 37 curated test cases across all 5 language profiles (valid, invalid, and edge cases) |
| `js/visualizers.js` | SVG state diagram renderer, input tape renderer, animated LIFO stack renderer, and recursive SVG parse tree renderer |
| `js/app.js` | UI controller managing profile switching, playback timer, keyboard shortcuts, trace/rule highlighting, and automated test runner |

### NPDA Simulation Algorithm (BFS)
Because JavaScript executes deterministically, `runPalindromeNPDA()` simulates non-determinism via **Breadth-First Search** over `(state, index, stack)` configurations:
- Maintains a queue of active computation paths and a `visited` set keyed by `state|index|stack`.
- At every state in `q₀`, enqueues both the **ε-guess branch** (`P3`: jump to `q₁`) and the **push branch** (`P1`/`P2`: consume next character).
- Stops immediately upon finding an accepting path (`q₁`, EOF, stack top `Z₀`) and displays both the **winning trace** and a summary of explored midpoint guesses.
- If all branches die (up to a safety cap of `400` explored configurations), rejects and displays the deepest explored branch.

### Complexity Analysis
| Mode | Time Complexity | Space Complexity |
| --- | --- | --- |
| DPDA (`brackets`, `arithmetic`, `html`, `anbn`) | `O(n)` | `O(n)` stack |
| NPDA (`palindrome` BFS) | `O(n²)` bounded | `O(n²)` queued paths |

---

## 6. Test Cases & Verification

The built-in **Test Suite** tab executes `PDAEngine.analyze()` on **37 test cases** covering valid inputs, crossed nesting, unclosed delimiters, extra closing symbols, operator errors, tag mismatches, odd-length palindromes, empty strings, and invalid alphabet symbols.

Representative results:

| Profile | Input | Category | Expected | Actual |
| --- | --- | --- | --- | --- |
| Nested Brackets | `({[()]})` | Valid (Deep) | ACCEPT | ACCEPT |
| Nested Brackets | `{a + (b * [c - d])}` | Code Mode | ACCEPT | ACCEPT |
| Nested Brackets | `([)]` | Crossed Nesting | REJECT | REJECT |
| Arithmetic | `((a + b) * -3) / (c - 1)` | Valid (Nested) | ACCEPT | ACCEPT |
| Arithmetic | `(a + * b)` | Double Operator | REJECT | REJECT |
| HTML/XML | `<div><p>Hello<br/></p></div>` | Valid (Nested) | ACCEPT | ACCEPT |
| HTML/XML | `<div><p>Crossed</div></p>` | Crossed Tags | REJECT | REJECT |
| Balanced `aⁿbⁿ` | `aaabbb` | Valid (`n=3`) | ACCEPT | ACCEPT |
| Balanced `aⁿbⁿ` | `abab` | Wrong Order | REJECT | REJECT |
| Palindrome `wwᴿ` | `aabbaa` | Valid (len=6) | ACCEPT | ACCEPT |
| Palindrome `wwᴿ` | `aba` | Odd Length | REJECT | REJECT |
| Palindrome `wwᴿ` | `abca` | Invalid Symbol | REJECT | REJECT |

---

## 7. Limitations & Future Scope

1. **Bounded NPDA Exploration:** The BFS cap (`400` configurations) prevents UI freezes on pathological long inputs; interactive visualization is targeted at educational strings up to ~40–60 tokens.
2. **HTML5 Void Elements:** Implicitly unclosed HTML5 tags (such as bare `<br>` without `/`) must be written in strict XML self-closing form (`<br/>`) to match the formal grammar.
3. **Future Enhancements:** Add user-defined custom PDA transition editing, JSON/SVG export of parse trees, and a **Pushdown-to-CFG equivalence converter** view.

---

## 8. Conclusion

PDA-Lab successfully demonstrates the practical power of Pushdown Automata in solving real-world recursive syntax recognition problems that are mathematically impossible for Finite Automata alone. By combining formal 7-tuple simulation, Regex lexical analysis, DPDA and NPDA execution, live Instantaneous Descriptions, parse tree rendering, CFG derivation, and automated testing in a pure HTML/CSS/JavaScript web app (without JFLAP), the project provides both a functional engineering tool and a clear pedagogical model for Theory of Computation.
