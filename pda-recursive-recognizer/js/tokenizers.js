/**
 * js/tokenizers.js
 * Lexical analyzers (Type 3 / Regular Expression scanners) that convert raw
 * input strings into clean token streams for each Pushdown Automaton profile.
 */

(function (global) {
  "use strict";

  const OPEN_TO_CLOSE = { "(": ")", "{": "}", "[": "]" };
  const CLOSE_TO_OPEN = { ")": "(", "}": "{", "]": "[" };

  function tokenizeBrackets(input, options = {}) {
    const ignoreNonDelim = options.ignoreNonDelim !== false;
    const tokens = [];
    const skipped = [];

    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (OPEN_TO_CLOSE[ch]) {
        tokens.push({
          type: "open",
          symbol: ch,
          display: ch,
          expectedClose: OPEN_TO_CLOSE[ch],
          start: i,
          end: i + 1,
        });
      } else if (CLOSE_TO_OPEN[ch]) {
        tokens.push({
          type: "close",
          symbol: ch,
          display: ch,
          expectedOpen: CLOSE_TO_OPEN[ch],
          start: i,
          end: i + 1,
        });
      } else if (/\s/.test(ch)) {
        continue;
      } else if (ignoreNonDelim) {
        skipped.push(ch);
      } else {
        return {
          ok: false,
          error: `Unexpected character '${ch}' at position ${i}. Only (), {}, [] are allowed in strict mode.`,
          tokens,
        };
      }
    }

    return {
      ok: true,
      tokens,
      note:
        skipped.length > 0
          ? `Regex lexer ignored ${skipped.length} non-bracket character(s) in code mode.`
          : "",
    };
  }

  function tokenizeArithmetic(input) {
    const tokens = [];
    const patterns = [
      { type: "ws", regex: /^\s+/ },
      { type: "num", regex: /^\d+(?:\.\d+)?/ },
      { type: "id", regex: /^[a-zA-Z_][a-zA-Z0-9_]*/ },
      { type: "lparen", regex: /^\(/ },
      { type: "rparen", regex: /^\)/ },
      { type: "op", regex: /^[+\-*/^]/ },
    ];

    let pos = 0;
    while (pos < input.length) {
      const slice = input.slice(pos);
      let matched = false;

      for (const pat of patterns) {
        const m = slice.match(pat.regex);
        if (m) {
          const val = m[0];
          if (pat.type !== "ws") {
            tokens.push({
              type: pat.type,
              symbol:
                pat.type === "num"
                  ? "num"
                  : pat.type === "id"
                  ? "id"
                  : pat.type === "op"
                  ? val
                  : val,
              display: val,
              start: pos,
              end: pos + val.length,
            });
          }
          pos += val.length;
          matched = true;
          break;
        }
      }

      if (!matched) {
        return {
          ok: false,
          error: `Lexical error: invalid token starting at '${input[pos]}' (index ${pos}).`,
          tokens,
        };
      }
    }

    return { ok: true, tokens, note: "" };
  }

  function tokenizeHtml(input) {
    const tokens = [];
    let pos = 0;

    while (pos < input.length) {
      const ch = input[pos];
      if (ch === "<") {
        const closeIdx = input.indexOf(">", pos);
        if (closeIdx === -1) {
          return {
            ok: false,
            error: `Lexical error: unclosed '<' bracket starting at index ${pos}.`,
            tokens,
          };
        }

        const raw = input.slice(pos, closeIdx + 1);

        // HTML comment <!-- ... -->
        if (raw.startsWith("<!--")) {
          const commentEnd = input.indexOf("-->", pos + 4);
          if (commentEnd === -1) {
            return {
              ok: false,
              error: `Lexical error: unclosed HTML comment at index ${pos}.`,
              tokens,
            };
          }
          pos = commentEnd + 3;
          continue;
        }

        // Closing tag </tag>
        const closeMatch = raw.match(/^<\/\s*([a-zA-Z][a-zA-Z0-9-]*)\s*>$/);
        if (closeMatch) {
          const tag = closeMatch[1].toLowerCase();
          tokens.push({
            type: "closeTag",
            tag,
            symbol: `</${tag}>`,
            display: `</${tag}>`,
            start: pos,
            end: closeIdx + 1,
          });
          pos = closeIdx + 1;
          continue;
        }

        // Self-closing tag <tag ... />
        const selfMatch = raw.match(/^<\s*([a-zA-Z][a-zA-Z0-9-]*)(?:\s+[^<>]*?)?\/>$/);
        if (selfMatch) {
          const tag = selfMatch[1].toLowerCase();
          tokens.push({
            type: "selfTag",
            tag,
            symbol: `<${tag}/>`,
            display: `<${tag}/>`,
            start: pos,
            end: closeIdx + 1,
          });
          pos = closeIdx + 1;
          continue;
        }

        // Opening tag <tag ...>
        const openMatch = raw.match(/^<\s*([a-zA-Z][a-zA-Z0-9-]*)(?:\s+[^<>]*?)?>$/);
        if (openMatch) {
          const tag = openMatch[1].toLowerCase();
          tokens.push({
            type: "openTag",
            tag,
            symbol: `<${tag}>`,
            display: `<${tag}>`,
            start: pos,
            end: closeIdx + 1,
          });
          pos = closeIdx + 1;
          continue;
        }

        return {
          ok: false,
          error: `Lexical error: malformed tag '${raw}' at index ${pos}.`,
          tokens,
        };
      } else {
        const nextLt = input.indexOf("<", pos);
        const end = nextLt === -1 ? input.length : nextLt;
        const text = input.slice(pos, end);
        const trimmed = text.trim();
        if (trimmed.length > 0) {
          tokens.push({
            type: "text",
            symbol: "text",
            display: trimmed.length > 12 ? trimmed.slice(0, 10) + "…" : trimmed,
            rawText: trimmed,
            start: pos,
            end,
          });
        }
        pos = end;
      }
    }

    return { ok: true, tokens, note: "" };
  }

  function tokenizeAB(input) {
    const tokens = [];
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (/\s/.test(ch)) continue;
      if (ch === "a" || ch === "b") {
        tokens.push({
          type: ch,
          symbol: ch,
          display: ch,
          start: i,
          end: i + 1,
        });
      } else {
        return {
          ok: false,
          error: `Invalid symbol '${ch}' at index ${i}. Alphabet Σ is strictly {a, b}.`,
          tokens,
        };
      }
    }
    return { ok: true, tokens, note: "" };
  }

  global.PDATokenizers = {
    brackets: tokenizeBrackets,
    arithmetic: tokenizeArithmetic,
    html: tokenizeHtml,
    anbn: tokenizeAB,
    palindrome: tokenizeAB,
  };
})(window);
