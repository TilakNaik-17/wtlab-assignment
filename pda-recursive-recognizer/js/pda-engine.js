/**
 * js/pda-engine.js
 * Core Pushdown Automaton simulation engine supporting both DPDA and NPDA
 * execution, Instantaneous Description traces, BFS branching explorer,
 * recursive parse tree construction, and CFG leftmost derivation generation.
 */

(function (global) {
  "use strict";

  const Z0 = "Z₀";

  function formatRemaining(tokens, index) {
    if (index >= tokens.length) return "ε";
    const rest = tokens.slice(index).map((t) => t.display);
    const joined = rest.join(tokens.some((t) => t.display.length > 1) ? " " : "");
    return joined.length > 32 ? joined.slice(0, 30) + "…" : joined;
  }

  function formatStackTopFirst(stack) {
    return [...stack].reverse().join(" ");
  }

  function makeStep(data) {
    return {
      step: data.step,
      state: data.state,
      index: data.index,
      readDisplay: data.readDisplay ?? "—",
      remaining: data.remaining,
      stack: [...data.stack],
      op: data.op,
      ruleId: data.ruleId,
      ruleFormula: data.ruleFormula,
      explanation: data.explanation,
      isReject: Boolean(data.isReject),
      isAccept: Boolean(data.isAccept),
    };
  }

  // ==================== 1. NESTED BRACKETS (DPDA) ====================
  function runBrackets(tokens) {
    let state = "q0";
    let stack = [Z0];
    let index = 0;
    let maxDepth = 1;
    const steps = [
      makeStep({
        step: 0,
        state,
        index,
        readDisplay: "—",
        remaining: formatRemaining(tokens, index),
        stack,
        op: "INIT",
        ruleId: "INIT",
        ruleFormula: "Start configuration",
        explanation: "Initialize PDA in start state q₀ with bottom sentinel Z₀ on stack.",
      }),
    ];

    let accepted = false;
    let reason = "";

    while (index < tokens.length) {
      const tok = tokens[index];
      const top = stack[stack.length - 1];

      if (tok.type === "open") {
        stack.push(tok.symbol);
        index++;
        maxDepth = Math.max(maxDepth, stack.length);
        steps.push(
          makeStep({
            step: steps.length,
            state: "q0",
            index,
            readDisplay: tok.display,
            remaining: formatRemaining(tokens, index),
            stack,
            op: "PUSH",
            ruleId: "B1",
            ruleFormula: `δ(q₀, '${tok.symbol}', '${top}') = (q₀, '${tok.symbol} ${top}')`,
            explanation: `Opening bracket '${tok.symbol}' read. Push '${tok.symbol}' onto the stack to remember it must be closed later.`,
          })
        );
      } else if (tok.type === "close") {
        const ruleMap = { ")": "B2", "}": "B3", "]": "B4" };
        if (top === tok.expectedOpen) {
          stack.pop();
          index++;
          steps.push(
            makeStep({
              step: steps.length,
              state: "q0",
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "POP",
              ruleId: ruleMap[tok.symbol],
              ruleFormula: `δ(q₀, '${tok.symbol}', '${top}') = (q₀, ε)`,
              explanation: `Closing bracket '${tok.symbol}' matches stack top '${top}'. Pop '${top}' from stack.`,
            })
          );
        } else {
          reason =
            top === Z0
              ? `Rejected at position ${tok.start}: unexpected closing bracket '${tok.symbol}' when stack only contains Z₀.`
              : `Rejected at position ${tok.start}: crossed/mismatched delimiter '${tok.symbol}' does not match stack top '${top}'.`;
          steps.push(
            makeStep({
              step: steps.length,
              state: "q0",
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "REJECT",
              ruleId: "HALT",
              ruleFormula: `δ(q₀, '${tok.symbol}', '${top}') = undefined`,
              explanation: reason,
              isReject: true,
            })
          );
          return { accepted: false, reason, steps, maxDepth, branches: null };
        }
      }
    }

    const top = stack[stack.length - 1];
    if (top === Z0) {
      accepted = true;
      state = "q_accept";
      reason = "Accepted: all input consumed and stack returned to sentinel Z₀, transitioning into final state q_accept.";
      steps.push(
        makeStep({
          step: steps.length,
          state,
          index,
          readDisplay: "ε",
          remaining: "ε",
          stack,
          op: "ACCEPT",
          ruleId: "B5",
          ruleFormula: "δ(q₀, ε, Z₀) = (q_accept, Z₀)",
          explanation: reason,
          isAccept: true,
        })
      );
    } else {
      const unclosed = stack.slice(1).join(" ");
      reason = `Rejected: end of input reached with unclosed bracket(s) remaining on stack: [ ${unclosed} ].`;
      steps.push(
        makeStep({
          step: steps.length,
          state: "q0",
          index,
          readDisplay: "ε",
          remaining: "ε",
          stack,
          op: "REJECT",
          ruleId: "HALT",
          ruleFormula: `δ(q₀, ε, '${top}') = undefined`,
          explanation: reason,
          isReject: true,
        })
      );
    }

    return { accepted, reason, steps, maxDepth, branches: null };
  }

  // ==================== 2. ARITHMETIC EXPRESSIONS (DPDA) ====================
  function runArithmetic(tokens) {
    let state = "q_exp";
    let stack = [Z0];
    let index = 0;
    let maxDepth = 1;
    const steps = [
      makeStep({
        step: 0,
        state,
        index,
        readDisplay: "—",
        remaining: formatRemaining(tokens, index),
        stack,
        op: "INIT",
        ruleId: "INIT",
        ruleFormula: "Start configuration",
        explanation: "Start in q_exp (expecting an operand, unary '-', or '(') with Z₀ on stack.",
      }),
    ];

    while (index < tokens.length) {
      const tok = tokens[index];
      const top = stack[stack.length - 1];

      if (state === "q_exp") {
        if (tok.type === "lparen") {
          stack.push("(");
          index++;
          maxDepth = Math.max(maxDepth, stack.length);
          steps.push(
            makeStep({
              step: steps.length,
              state: "q_exp",
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "PUSH",
              ruleId: "E1",
              ruleFormula: `δ(q_exp, '(', '${top}') = (q_exp, '( ${top}')`,
              explanation: "Opening '(' pushed onto stack. Still in q_exp expecting an operand inside the sub-expression.",
            })
          );
        } else if (tok.type === "num" || tok.type === "id") {
          state = "q_op";
          index++;
          steps.push(
            makeStep({
              step: steps.length,
              state,
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "SHIFT",
              ruleId: "E2",
              ruleFormula: `δ(q_exp, ${tok.type}, '${top}') = (q_op, '${top}')`,
              explanation: `Operand '${tok.display}' (${tok.type}) read. Switch to q_op expecting a binary operator or ')'.`,
            })
          );
        } else if (tok.type === "op" && tok.display === "-") {
          index++;
          steps.push(
            makeStep({
              step: steps.length,
              state: "q_exp",
              index,
              readDisplay: "- (unary)",
              remaining: formatRemaining(tokens, index),
              stack,
              op: "UNARY",
              ruleId: "E3",
              ruleFormula: `δ(q_exp, unary '-', '${top}') = (q_exp, '${top}')`,
              explanation: "Unary minus read. Remain in q_exp waiting for the operand being negated.",
            })
          );
        } else {
          const reason = `Rejected at '${tok.display}' (index ${tok.start}): expected an operand, unary '-', or '(' in state q_exp.`;
          steps.push(
            makeStep({
              step: steps.length,
              state,
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "REJECT",
              ruleId: "HALT",
              ruleFormula: `δ(q_exp, '${tok.display}', '${top}') = undefined`,
              explanation: reason,
              isReject: true,
            })
          );
          return { accepted: false, reason, steps, maxDepth, branches: null };
        }
      } else if (state === "q_op") {
        if (tok.type === "op") {
          state = "q_exp";
          index++;
          steps.push(
            makeStep({
              step: steps.length,
              state,
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "SHIFT",
              ruleId: "E4",
              ruleFormula: `δ(q_op, '${tok.display}', '${top}') = (q_exp, '${top}')`,
              explanation: `Binary operator '${tok.display}' read. Switch to q_exp expecting the right-hand operand.`,
            })
          );
        } else if (tok.type === "rparen") {
          if (top === "(") {
            stack.pop();
            index++;
            steps.push(
              makeStep({
                step: steps.length,
                state: "q_op",
                index,
                readDisplay: tok.display,
                remaining: formatRemaining(tokens, index),
                stack,
                op: "POP",
                ruleId: "E5",
                ruleFormula: "δ(q_op, ')', '(') = (q_op, ε)",
                explanation: "Closing ')' matches '(' on stack top. Pop '(' and stay in q_op.",
              })
            );
          } else {
            const reason = `Rejected at ')' (index ${tok.start}): no matching '(' on stack (top is Z₀).`;
            steps.push(
              makeStep({
                step: steps.length,
                state,
                index,
                readDisplay: tok.display,
                remaining: formatRemaining(tokens, index),
                stack,
                op: "REJECT",
                ruleId: "HALT",
                ruleFormula: "δ(q_op, ')', Z₀) = undefined",
                explanation: reason,
                isReject: true,
              })
            );
            return { accepted: false, reason, steps, maxDepth, branches: null };
          }
        } else {
          const reason = `Rejected at '${tok.display}' (index ${tok.start}): expected an operator or ')' in state q_op.`;
          steps.push(
            makeStep({
              step: steps.length,
              state,
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "REJECT",
              ruleId: "HALT",
              ruleFormula: `δ(q_op, '${tok.display}', '${top}') = undefined`,
              explanation: reason,
              isReject: true,
            })
          );
          return { accepted: false, reason, steps, maxDepth, branches: null };
        }
      }
    }

    const top = stack[stack.length - 1];
    if (state === "q_op" && top === Z0) {
      const reason = "Accepted: valid expression ended in q_op with balanced parentheses (stack top Z₀), entering q_accept.";
      steps.push(
        makeStep({
          step: steps.length,
          state: "q_accept",
          index,
          readDisplay: "ε",
          remaining: "ε",
          stack,
          op: "ACCEPT",
          ruleId: "E6",
          ruleFormula: "δ(q_op, ε, Z₀) = (q_accept, Z₀)",
          explanation: reason,
          isAccept: true,
        })
      );
      return { accepted: true, reason, steps, maxDepth, branches: null };
    }

    const reason =
      state === "q_exp"
        ? "Rejected: expression ended unexpectedly while expecting an operand."
        : `Rejected: ${stack.length - 1} unclosed '(' parenthesis(es) remaining on stack.`;
    steps.push(
      makeStep({
        step: steps.length,
        state,
        index,
        readDisplay: "ε",
        remaining: "ε",
        stack,
        op: "REJECT",
        ruleId: "HALT",
        ruleFormula: `δ(${state}, ε, '${top}') = undefined`,
        explanation: reason,
        isReject: true,
      })
    );
    return { accepted: false, reason, steps, maxDepth, branches: null };
  }

  // ==================== 3. HTML / XML TAGS (DPDA) ====================
  function runHtml(tokens) {
    let stack = [Z0];
    let index = 0;
    let maxDepth = 1;
    const steps = [
      makeStep({
        step: 0,
        state: "q0",
        index,
        readDisplay: "—",
        remaining: formatRemaining(tokens, index),
        stack,
        op: "INIT",
        ruleId: "INIT",
        ruleFormula: "Start configuration",
        explanation: "Start HTML/XML PDA in q₀ with bottom sentinel Z₀.",
      }),
    ];

    while (index < tokens.length) {
      const tok = tokens[index];
      const top = stack[stack.length - 1];

      if (tok.type === "openTag") {
        stack.push(tok.tag);
        index++;
        maxDepth = Math.max(maxDepth, stack.length);
        steps.push(
          makeStep({
            step: steps.length,
            state: "q0",
            index,
            readDisplay: tok.display,
            remaining: formatRemaining(tokens, index),
            stack,
            op: "PUSH",
            ruleId: "H1",
            ruleFormula: `δ(q₀, <${tok.tag}>, ${top}) = (q₀, ${tok.tag} ${top})`,
            explanation: `Opening tag <${tok.tag}> pushed onto stack. Expect matching </${tok.tag}> before closing parent tags.`,
          })
        );
      } else if (tok.type === "closeTag") {
        if (top === tok.tag) {
          stack.pop();
          index++;
          steps.push(
            makeStep({
              step: steps.length,
              state: "q0",
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "POP",
              ruleId: "H2",
              ruleFormula: `δ(q₀, </${tok.tag}>, ${top}) = (q₀, ε)`,
              explanation: `Closing tag </${tok.tag}> matches most recently opened tag '${top}'. Pop '${top}'.`,
            })
          );
        } else {
          const reason =
            top === Z0
              ? `Rejected: unexpected closing tag </${tok.tag}> when no tag is open (stack top Z₀).`
              : `Rejected: tag mismatch! Found </${tok.tag}> but expected </${top}> (LIFO order violated).`;
          steps.push(
            makeStep({
              step: steps.length,
              state: "q0",
              index,
              readDisplay: tok.display,
              remaining: formatRemaining(tokens, index),
              stack,
              op: "REJECT",
              ruleId: "HALT",
              ruleFormula: `δ(q₀, </${tok.tag}>, ${top}) = undefined`,
              explanation: reason,
              isReject: true,
            })
          );
          return { accepted: false, reason, steps, maxDepth, branches: null };
        }
      } else if (tok.type === "selfTag") {
        index++;
        steps.push(
          makeStep({
            step: steps.length,
            state: "q0",
            index,
            readDisplay: tok.display,
            remaining: formatRemaining(tokens, index),
            stack,
            op: "KEEP",
            ruleId: "H3",
            ruleFormula: `δ(q₀, <${tok.tag}/>, ${top}) = (q₀, ${top})`,
            explanation: `Self-closing tag <${tok.tag}/> opens and closes immediately; stack remains unchanged.`,
          })
        );
      } else if (tok.type === "text") {
        index++;
        steps.push(
          makeStep({
            step: steps.length,
            state: "q0",
            index,
            readDisplay: tok.display,
            remaining: formatRemaining(tokens, index),
            stack,
            op: "KEEP",
            ruleId: "H4",
            ruleFormula: `δ(q₀, text, ${top}) = (q₀, ${top})`,
            explanation: `Text node '${tok.display}' does not affect tag nesting; stack unchanged.`,
          })
        );
      }
    }

    const top = stack[stack.length - 1];
    if (top === Z0) {
      const reason = "Accepted: every opened HTML/XML tag was properly closed in strict LIFO order.";
      steps.push(
        makeStep({
          step: steps.length,
          state: "q_accept",
          index,
          readDisplay: "ε",
          remaining: "ε",
          stack,
          op: "ACCEPT",
          ruleId: "H5",
          ruleFormula: "δ(q₀, ε, Z₀) = (q_accept, Z₀)",
          explanation: reason,
          isAccept: true,
        })
      );
      return { accepted: true, reason, steps, maxDepth, branches: null };
    }

    const unclosed = stack.slice(1).map((t) => `<${t}>`).join(" ");
    const reason = `Rejected: document ended with unclosed tag(s) on stack: ${unclosed}.`;
    steps.push(
      makeStep({
        step: steps.length,
        state: "q0",
        index,
        readDisplay: "ε",
        remaining: "ε",
        stack,
        op: "REJECT",
        ruleId: "HALT",
        ruleFormula: `δ(q₀, ε, ${top}) = undefined`,
        explanation: reason,
        isReject: true,
      })
    );
    return { accepted: false, reason, steps, maxDepth, branches: null };
  }

  // ==================== 4. BALANCED a^n b^n (DPDA) ====================
  function runAnBn(tokens) {
    let state = "q0";
    let stack = [Z0];
    let index = 0;
    let maxDepth = 1;
    const steps = [
      makeStep({
        step: 0,
        state,
        index,
        readDisplay: "—",
        remaining: formatRemaining(tokens, index),
        stack,
        op: "INIT",
        ruleId: "INIT",
        ruleFormula: "Start configuration",
        explanation: "Start in q₀. Each 'a' pushes marker A onto the stack.",
      }),
    ];

    while (index < tokens.length) {
      const tok = tokens[index];
      const top = stack[stack.length - 1];

      if (state === "q0" && tok.symbol === "a") {
        stack.push("A");
        index++;
        maxDepth = Math.max(maxDepth, stack.length);
        steps.push(
          makeStep({
            step: steps.length,
            state: "q0",
            index,
            readDisplay: "a",
            remaining: formatRemaining(tokens, index),
            stack,
            op: "PUSH",
            ruleId: "A1",
            ruleFormula: `δ(q₀, a, ${top}) = (q₀, A ${top})`,
            explanation: "Read 'a' in q₀. Push marker A to count it.",
          })
        );
      } else if (state === "q0" && tok.symbol === "b" && top === "A") {
        stack.pop();
        state = "q1";
        index++;
        steps.push(
          makeStep({
            step: steps.length,
            state: "q1",
            index,
            readDisplay: "b",
            remaining: formatRemaining(tokens, index),
            stack,
            op: "POP",
            ruleId: "A2",
            ruleFormula: "δ(q₀, b, A) = (q₁, ε)",
            explanation: "First 'b' encountered! Switch deterministically to q₁ and pop one A.",
          })
        );
      } else if (state === "q1" && tok.symbol === "b" && top === "A") {
        stack.pop();
        index++;
        steps.push(
          makeStep({
            step: steps.length,
            state: "q1",
            index,
            readDisplay: "b",
            remaining: formatRemaining(tokens, index),
            stack,
            op: "POP",
            ruleId: "A3",
            ruleFormula: "δ(q₁, b, A) = (q₁, ε)",
            explanation: "Read 'b' in q₁. Pop matching A from stack.",
          })
        );
      } else {
        const reason =
          state === "q0" && tok.symbol === "b"
            ? "Rejected: saw 'b' before any 'a' (n must be ≥ 1)."
            : state === "q1" && tok.symbol === "a"
            ? "Rejected: 'a' cannot appear after 'b' has started in aⁿbⁿ."
            : "Rejected: more 'b' symbols than 'a' symbols (stack empty of A markers).";
        steps.push(
          makeStep({
            step: steps.length,
            state,
            index,
            readDisplay: tok.symbol,
            remaining: formatRemaining(tokens, index),
            stack,
            op: "REJECT",
            ruleId: "HALT",
            ruleFormula: `δ(${state}, '${tok.symbol}', ${top}) = undefined`,
            explanation: reason,
            isReject: true,
          })
        );
        return { accepted: false, reason, steps, maxDepth, branches: null };
      }
    }

    const top = stack[stack.length - 1];
    if (state === "q1" && top === Z0) {
      const reason = "Accepted: equal number of 'a's followed by 'b's (n ≥ 1), returning stack to Z₀.";
      steps.push(
        makeStep({
          step: steps.length,
          state: "q_accept",
          index,
          readDisplay: "ε",
          remaining: "ε",
          stack,
          op: "ACCEPT",
          ruleId: "A4",
          ruleFormula: "δ(q₁, ε, Z₀) = (q_accept, Z₀)",
          explanation: reason,
          isAccept: true,
        })
      );
      return { accepted: true, reason, steps, maxDepth, branches: null };
    }

    const reason =
      tokens.length === 0
        ? "Rejected: empty string ε is not in { aⁿbⁿ | n ≥ 1 }."
        : state === "q0"
        ? "Rejected: input ended while still reading 'a's (no 'b's found)."
        : `Rejected: more 'a's than 'b's (${stack.length - 1} unmatched A marker(s) left on stack).`;
    steps.push(
      makeStep({
        step: steps.length,
        state,
        index,
        readDisplay: "ε",
        remaining: "ε",
        stack,
        op: "REJECT",
        ruleId: "HALT",
        ruleFormula: `δ(${state}, ε, ${top}) = undefined`,
        explanation: reason,
        isReject: true,
      })
    );
    return { accepted: false, reason, steps, maxDepth, branches: null };
  }

  // ==================== 5. EVEN PALINDROME ww^R (NPDA via BFS) ====================
  function runPalindromeNPDA(tokens) {
    const MAX_EXPLORED = 400;
    const initStep = makeStep({
      step: 0,
      state: "q0",
      index: 0,
      readDisplay: "—",
      remaining: formatRemaining(tokens, 0),
      stack: [Z0],
      op: "INIT",
      ruleId: "INIT",
      ruleFormula: "Start configuration",
      explanation: "NPDA starts in q₀ with Z₀. At every step, it can push the next symbol OR ε-guess the midpoint into q₁.",
    });

    const queue = [
      {
        state: "q0",
        index: 0,
        stack: [Z0],
        maxDepth: 1,
        steps: [initStep],
        guessPos: null,
      },
    ];
    const visited = new Set(["q0|0|" + Z0]);
    const branchOutcomes = [];
    let explored = 0;
    let winningBranch = null;
    let bestFailure = queue[0];

    while (queue.length > 0 && explored < MAX_EXPLORED) {
      const curr = queue.shift();
      explored++;

      if (
        curr.steps.length > bestFailure.steps.length ||
        (curr.steps.length === bestFailure.steps.length && curr.index > bestFailure.index)
      ) {
        bestFailure = curr;
      }

      const top = curr.stack[curr.stack.length - 1];

      // Accept check in q1 at EOF with Z0
      if (curr.state === "q1" && curr.index === tokens.length && top === Z0) {
        const finalStep = makeStep({
          step: curr.steps.length,
          state: "q_accept",
          index: curr.index,
          readDisplay: "ε",
          remaining: "ε",
          stack: curr.stack,
          op: "ACCEPT",
          ruleId: "P6",
          ruleFormula: "δ(q₁, ε, Z₀) = (q_accept, Z₀)",
          explanation: `Winning branch! Midpoint guess at index ${curr.guessPos} matched w and wᴿ identically.`,
          isAccept: true,
        });
        winningBranch = {
          steps: [...curr.steps, finalStep],
          maxDepth: curr.maxDepth,
          guessPos: curr.guessPos,
        };
        branchOutcomes.push({
          guessPos: curr.guessPos,
          status: "ACCEPTED",
          detail: `Midpoint ${curr.guessPos} → matched EOF with Z₀`,
          winner: true,
        });
        break;
      }

      if (curr.state === "q0") {
        // Branch A: Non-deterministic ε-guess to q1 (midpoint reached)
        const guessKey = `q1|${curr.index}|${curr.stack.join(",")}`;
        if (!visited.has(guessKey)) {
          visited.add(guessKey);
          const s = makeStep({
            step: curr.steps.length,
            state: "q1",
            index: curr.index,
            readDisplay: "ε (guess)",
            remaining: formatRemaining(tokens, curr.index),
            stack: curr.stack,
            op: "ε-GUESS",
            ruleId: "P3",
            ruleFormula: `δ(q₀, ε, ${top}) = (q₁, ${top})`,
            explanation: `Non-deterministic guess: assume midpoint is at index ${curr.index}. Switch to q₁ to match wᴿ.`,
          });
          queue.push({
            state: "q1",
            index: curr.index,
            stack: [...curr.stack],
            maxDepth: curr.maxDepth,
            steps: [...curr.steps, s],
            guessPos: curr.index,
          });
        }

        // Branch B: Continue pushing symbol onto stack
        if (curr.index < tokens.length) {
          const tok = tokens[curr.index];
          const sym = tok.symbol === "a" ? "A" : "B";
          const ruleId = tok.symbol === "a" ? "P1" : "P2";
          const nextStack = [...curr.stack, sym];
          const nextKey = `q0|${curr.index + 1}|${nextStack.join(",")}`;
          if (!visited.has(nextKey)) {
            visited.add(nextKey);
            const s = makeStep({
              step: curr.steps.length,
              state: "q0",
              index: curr.index + 1,
              readDisplay: tok.symbol,
              remaining: formatRemaining(tokens, curr.index + 1),
              stack: nextStack,
              op: "PUSH",
              ruleId,
              ruleFormula: `δ(q₀, ${tok.symbol}, ${top}) = (q₀, ${sym} ${top})`,
              explanation: `Push ${sym} for '${tok.symbol}' while building the first half w.`,
            });
            queue.push({
              state: "q0",
              index: curr.index + 1,
              stack: nextStack,
              maxDepth: Math.max(curr.maxDepth, nextStack.length),
              steps: [...curr.steps, s],
              guessPos: null,
            });
          }
        }
      } else if (curr.state === "q1") {
        if (curr.index < tokens.length) {
          const tok = tokens[curr.index];
          const expectedTop = tok.symbol === "a" ? "A" : "B";
          const ruleId = tok.symbol === "a" ? "P4" : "P5";
          if (top === expectedTop) {
            const nextStack = curr.stack.slice(0, -1);
            const nextKey = `q1|${curr.index + 1}|${nextStack.join(",")}`;
            if (!visited.has(nextKey)) {
              visited.add(nextKey);
              const s = makeStep({
                step: curr.steps.length,
                state: "q1",
                index: curr.index + 1,
                readDisplay: tok.symbol,
                remaining: formatRemaining(tokens, curr.index + 1),
                stack: nextStack,
                op: "POP",
                ruleId,
                ruleFormula: `δ(q₁, ${tok.symbol}, ${expectedTop}) = (q₁, ε)`,
                explanation: `Matched '${tok.symbol}' with stack top ${expectedTop}. Pop ${expectedTop}.`,
              });
              queue.push({
                state: "q1",
                index: curr.index + 1,
                stack: nextStack,
                maxDepth: curr.maxDepth,
                steps: [...curr.steps, s],
                guessPos: curr.guessPos,
              });
            }
          } else {
            branchOutcomes.push({
              guessPos: curr.guessPos,
              status: "DEAD",
              detail: `Midpoint ${curr.guessPos} → mismatch '${tok.symbol}' vs top ${top} at index ${curr.index}`,
              winner: false,
            });
          }
        } else {
          // EOF reached with non-empty stack
          branchOutcomes.push({
            guessPos: curr.guessPos,
            status: "DEAD",
            detail: `Midpoint ${curr.guessPos} → EOF with ${curr.stack.length - 1} symbol(s) still on stack`,
            winner: false,
          });
        }
      }
    }

    // Sort branch summaries cleanly by guessPos
    branchOutcomes.sort((a, b) => (a.guessPos ?? 0) - (b.guessPos ?? 0));

    if (winningBranch) {
      return {
        accepted: true,
        reason: `Accepted via non-deterministic branch (midpoint guess at index ${winningBranch.guessPos}) after exploring ${explored} configuration(s).`,
        steps: winningBranch.steps,
        maxDepth: winningBranch.maxDepth,
        branches: {
          explored,
          winnerGuess: winningBranch.guessPos,
          outcomes: branchOutcomes,
        },
      };
    }

    const oddNote = tokens.length % 2 === 1 ? " (Odd length strings can never be of the form wwᴿ.)" : "";
    const reason = `Rejected: all ${branchOutcomes.length} midpoint guess branch(es) (${explored} configurations explored) failed to reach q_accept.${oddNote}`;
    const failStep = makeStep({
      step: bestFailure.steps.length,
      state: bestFailure.state,
      index: bestFailure.index,
      readDisplay: bestFailure.index < tokens.length ? tokens[bestFailure.index].symbol : "ε",
      remaining: formatRemaining(tokens, bestFailure.index),
      stack: bestFailure.stack,
      op: "REJECT",
      ruleId: "HALT",
      ruleFormula: "No accepting NPDA branch exists",
      explanation: reason,
      isReject: true,
    });

    return {
      accepted: false,
      reason,
      steps: [...bestFailure.steps, failStep],
      maxDepth: bestFailure.maxDepth,
      branches: {
        explored,
        winnerGuess: null,
        outcomes: branchOutcomes,
      },
    };
  }

  // ==================== PARSE TREE BUILDERS ====================
  function buildBracketsTree(tokens) {
    const root = { label: "S (Root)", kind: "root", children: [] };
    const nodeStack = [root];
    for (const tok of tokens) {
      if (tok.type === "open") {
        const grp = { label: `${tok.symbol} · ${tok.expectedClose}`, kind: "group", children: [] };
        nodeStack[nodeStack.length - 1].children.push(grp);
        nodeStack.push(grp);
      } else if (tok.type === "close") {
        nodeStack.pop();
      }
    }
    return root;
  }

  function buildArithmeticTree(tokens) {
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().type === "op" && (peek().display === "+" || peek().display === "-")) {
        const op = consume().display;
        const right = parseTerm();
        left = { label: op, kind: "op", children: [left, right] };
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      while (peek() && peek().type === "op" && (peek().display === "*" || peek().display === "/")) {
        const op = consume().display;
        const right = parsePower();
        left = { label: op, kind: "op", children: [left, right] };
      }
      return left;
    }

    function parsePower() {
      let left = parseFactor();
      if (peek() && peek().type === "op" && peek().display === "^") {
        const op = consume().display;
        const right = parsePower(); // right-associative
        left = { label: op, kind: "op", children: [left, right] };
      }
      return left;
    }

    function parseFactor() {
      const tok = peek();
      if (tok.type === "op" && tok.display === "-") {
        consume();
        return { label: "neg (-)", kind: "op", children: [parseFactor()] };
      }
      if (tok.type === "lparen") {
        consume();
        const inner = parseExpr();
        consume(); // ')'
        return { label: "( E )", kind: "group", children: [inner] };
      }
      consume();
      return { label: tok.display, kind: "leaf", children: [] };
    }

    return parseExpr();
  }

  function buildHtmlTree(tokens) {
    const root = { label: "Document", kind: "root", children: [] };
    const nodeStack = [root];
    for (const tok of tokens) {
      if (tok.type === "openTag") {
        const el = { label: `<${tok.tag}>`, kind: "group", children: [] };
        nodeStack[nodeStack.length - 1].children.push(el);
        nodeStack.push(el);
      } else if (tok.type === "closeTag") {
        nodeStack.pop();
      } else if (tok.type === "selfTag") {
        nodeStack[nodeStack.length - 1].children.push({ label: `<${tok.tag}/>`, kind: "leaf", children: [] });
      } else if (tok.type === "text") {
        nodeStack[nodeStack.length - 1].children.push({ label: `"${tok.display}"`, kind: "leaf", children: [] });
      }
    }
    return root;
  }

  function buildAnBnTree(tokens) {
    const n = tokens.length / 2;
    function make(level) {
      if (level === 1) {
        return {
          label: "S",
          kind: "root",
          children: [
            { label: "a", kind: "leaf", children: [] },
            { label: "b", kind: "leaf", children: [] },
          ],
        };
      }
      return {
        label: "S",
        kind: level === n ? "root" : "group",
        children: [
          { label: "a", kind: "leaf", children: [] },
          make(level - 1),
          { label: "b", kind: "leaf", children: [] },
        ],
      };
    }
    return make(n);
  }

  function buildPalindromeTree(tokens) {
    function make(l, r) {
      if (l > r) return { label: "ε", kind: "leaf", children: [] };
      const ch = tokens[l].symbol;
      return {
        label: "S",
        kind: l === 0 ? "root" : "group",
        children: [
          { label: ch, kind: "leaf", children: [] },
          make(l + 1, r - 1),
          { label: ch, kind: "leaf", children: [] },
        ],
      };
    }
    return make(0, tokens.length - 1);
  }

  // ==================== CFG DERIVATION BUILDERS ====================
  function buildBracketsDerivation(tokens) {
    const steps = [{ form: "S", rule: "start" }];
    if (tokens.length === 0) {
      steps.push({ form: "ε", rule: "S → ε" });
      return steps;
    }

    // Build leftmost derivation cleanly by replacing leftmost 'S'
    let current = "S";
    function derive(slice) {
      if (slice.length === 0) {
        current = current.replace("S", "").replace(/\s+/g, "");
        steps.push({ form: current || "ε", rule: "S → ε" });
        return;
      }
      let depth = 0;
      let split = -1;
      for (let i = 0; i < slice.length; i++) {
        if (slice[i].type === "open") depth++;
        else depth--;
        if (depth === 0) {
          split = i;
          break;
        }
      }
      const open = slice[0].symbol;
      const close = slice[split].symbol;
      current = current.replace("S", `${open}S${close}S`);
      steps.push({ form: current, rule: `S → ${open} S ${close} S` });
      derive(slice.slice(1, split));
      derive(slice.slice(split + 1));
    }

    derive(tokens);
    return steps.slice(0, 40);
  }

  function buildHtmlDerivation(tokens) {
    const steps = [{ form: "Doc", rule: "start" }];
    let current = "Doc";

    function deriveList(list) {
      if (list.length === 0) {
        current = current.replace(/\s*Doc\s*/, " ").replace(/\s+/g, " ").trim();
        const form = current || "ε";
        if (steps[steps.length - 1].form !== form) {
          steps.push({ form, rule: "Doc → ε" });
        }
        return;
      }
      const first = list[0];
      current = current.replace("Doc", "Node Doc");
      steps.push({ form: current, rule: "Doc → Node Doc" });

      if (first.type === "openTag") {
        let depth = 0;
        let closeIdx = -1;
        for (let i = 0; i < list.length; i++) {
          if (list[i].type === "openTag") depth++;
          else if (list[i].type === "closeTag") depth--;
          if (depth === 0) {
            closeIdx = i;
            break;
          }
        }
        current = current.replace("Node", `<${first.tag}>Doc</${first.tag}>`);
        steps.push({ form: current, rule: `Node → <${first.tag}> Doc </${first.tag}>` });
        deriveList(list.slice(1, closeIdx));
        deriveList(list.slice(closeIdx + 1));
      } else if (first.type === "selfTag") {
        current = current.replace("Node", `<${first.tag}/>`);
        steps.push({ form: current, rule: `Node → <${first.tag}/>` });
        deriveList(list.slice(1));
      } else {
        current = current.replace("Node", "text");
        steps.push({ form: current, rule: "Node → text" });
        deriveList(list.slice(1));
      }
    }

    deriveList(tokens);
    return steps.slice(0, 40);
  }

  function buildAnBnDerivation(tokens) {
    const n = tokens.length / 2;
    const steps = [{ form: "S", rule: "start" }];
    for (let i = 1; i < n; i++) {
      steps.push({ form: "a".repeat(i) + "S" + "b".repeat(i), rule: "S → a S b" });
    }
    steps.push({ form: "a".repeat(n) + "b".repeat(n), rule: "S → a b" });
    return steps;
  }

  function buildPalindromeDerivation(tokens) {
    const steps = [{ form: "S", rule: "start" }];
    const half = tokens.length / 2;
    let left = "";
    let right = "";
    for (let i = 0; i < half; i++) {
      const ch = tokens[i].symbol;
      left = left + ch;
      right = ch + right;
      steps.push({ form: `${left}S${right}`, rule: `S → ${ch} S ${ch}` });
    }
    steps.push({ form: left + right || "ε", rule: "S → ε" });
    return steps;
  }

  function buildArithmeticDerivation(tree) {
    // Emit a readable top-down expansion outline directly from the AST
    const steps = [{ form: "E", rule: "start" }];
    function render(node) {
      if (node.kind === "leaf") return node.label;
      if (node.kind === "group") return `(${render(node.children[0])})`;
      if (node.label === "neg (-)") return `-${render(node.children[0])}`;
      return `${render(node.children[0])} ${node.label} ${render(node.children[1])}`;
    }

    function expand(node, wrap) {
      if (node.kind === "leaf") {
        steps.push({ form: wrap(node.label), rule: `A → ${node.label}` });
      } else if (node.kind === "group") {
        steps.push({ form: wrap("( E )"), rule: "A → ( E )" });
        expand(node.children[0], (inner) => wrap(`(${inner})`));
      } else if (node.label === "neg (-)") {
        steps.push({ form: wrap("-F"), rule: "F → -F" });
        expand(node.children[0], (inner) => wrap(`-${inner}`));
      } else {
        const op = node.label;
        const leftStr = render(node.children[0]);
        const rightStr = render(node.children[1]);
        const [leftNT, rightNT, ruleName] =
          op === "+" || op === "-"
            ? ["E", "T", `E → E ${op} T`]
            : op === "*" || op === "/"
            ? ["T", "F", `T → T ${op} F`]
            : ["A", "P", "P → A ^ P"];
        steps.push({ form: wrap(`${leftNT} ${op} ${rightNT}`), rule: ruleName });
        expand(node.children[0], (inner) => wrap(`${inner} ${op} ${rightNT}`));
        expand(node.children[1], (inner) => wrap(`${leftStr} ${op} ${inner}`));
        if (steps.length < 40 && steps[steps.length - 1].form !== wrap(`${leftStr} ${op} ${rightStr}`)) {
          steps.push({ form: wrap(`${leftStr} ${op} ${rightStr}`), rule: "reduce" });
        }
      }
    }

    if (tree) {
      expand(tree, (s) => s);
      const finalExpr = render(tree);
      if (steps[steps.length - 1].form !== finalExpr) {
        steps.push({ form: finalExpr, rule: "done" });
      }
    }
    return steps.slice(0, 36);
  }

  // ==================== PUBLIC API ====================
  function analyze(profileId, rawInput, options = {}) {
    const tokenizer = global.PDATokenizers[profileId];
    if (!tokenizer) {
      throw new Error(`Unknown PDA profile: ${profileId}`);
    }

    const lexResult = tokenizer(rawInput, options);
    if (!lexResult.ok) {
      return {
        ok: false,
        lexError: lexResult.error,
        tokens: lexResult.tokens,
        accepted: false,
        reason: lexResult.error,
        steps: [],
        maxDepth: 1,
        parseTree: null,
        derivation: [],
        branches: null,
        note: "",
      };
    }

    const tokens = lexResult.tokens;
    let sim;
    if (profileId === "brackets") sim = runBrackets(tokens);
    else if (profileId === "arithmetic") sim = runArithmetic(tokens);
    else if (profileId === "html") sim = runHtml(tokens);
    else if (profileId === "anbn") sim = runAnBn(tokens);
    else if (profileId === "palindrome") sim = runPalindromeNPDA(tokens);
    else throw new Error(`Unsupported profile: ${profileId}`);

    let parseTree = null;
    let derivation = [];
    if (sim.accepted) {
      if (profileId === "brackets") {
        parseTree = buildBracketsTree(tokens);
        derivation = buildBracketsDerivation(tokens);
      } else if (profileId === "arithmetic") {
        parseTree = buildArithmeticTree(tokens);
        derivation = buildArithmeticDerivation(parseTree);
      } else if (profileId === "html") {
        parseTree = buildHtmlTree(tokens);
        derivation = buildHtmlDerivation(tokens);
      } else if (profileId === "anbn") {
        parseTree = buildAnBnTree(tokens);
        derivation = buildAnBnDerivation(tokens);
      } else if (profileId === "palindrome") {
        parseTree = buildPalindromeTree(tokens);
        derivation = buildPalindromeDerivation(tokens);
      }
    }

    return {
      ok: true,
      lexError: null,
      tokens,
      note: lexResult.note || "",
      accepted: sim.accepted,
      reason: sim.reason,
      steps: sim.steps,
      maxDepth: sim.maxDepth,
      branches: sim.branches,
      parseTree,
      derivation,
    };
  }

  global.PDAEngine = {
    analyze,
    formatStackTopFirst,
  };
})(window);
