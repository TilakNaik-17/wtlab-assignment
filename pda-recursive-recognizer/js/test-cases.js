/**
 * js/test-cases.js
 * Curated test suite covering valid, invalid, and boundary inputs across all
 * 5 Pushdown Automaton language profiles.
 */

(function (global) {
  "use strict";

  const TEST_CASES = [
    // Nested Brackets (DPDA)
    { profile: "brackets", input: "", expected: true, category: "Edge (ε)", options: { ignoreNonDelim: false } },
    { profile: "brackets", input: "()", expected: true, category: "Valid", options: { ignoreNonDelim: false } },
    { profile: "brackets", input: "({[()]})", expected: true, category: "Valid (Deep)", options: { ignoreNonDelim: false } },
    { profile: "brackets", input: "{a + (b * [c - d])}", expected: true, category: "Code Mode", options: { ignoreNonDelim: true } },
    { profile: "brackets", input: "([)]", expected: false, category: "Crossed Nesting", options: { ignoreNonDelim: false } },
    { profile: "brackets", input: "((()", expected: false, category: "Unclosed", options: { ignoreNonDelim: false } },
    { profile: "brackets", input: "())", expected: false, category: "Extra Closing", options: { ignoreNonDelim: false } },

    // Arithmetic Expressions (DPDA)
    { profile: "arithmetic", input: "42", expected: true, category: "Valid (Single)", options: {} },
    { profile: "arithmetic", input: "((a + b) * -3) / (c - 1)", expected: true, category: "Valid (Nested)", options: {} },
    { profile: "arithmetic", input: "x^2 + 2*x + 1", expected: true, category: "Valid (Power)", options: {} },
    { profile: "arithmetic", input: "-(a + (b * -(c)))", expected: true, category: "Valid (Unary -)", options: {} },
    { profile: "arithmetic", input: "(a + * b)", expected: false, category: "Double Operator", options: {} },
    { profile: "arithmetic", input: "((a + b)", expected: false, category: "Unclosed Paren", options: {} },
    { profile: "arithmetic", input: "a + ()", expected: false, category: "Empty Parens", options: {} },
    { profile: "arithmetic", input: "a b + 1", expected: false, category: "Missing Operator", options: {} },
    { profile: "arithmetic", input: "", expected: false, category: "Edge (Empty)", options: {} },

    // HTML / XML Tags (DPDA)
    { profile: "html", input: "<div><p>Hello<br/></p></div>", expected: true, category: "Valid (Nested)", options: {} },
    { profile: "html", input: "<ul class=\"list\"><li>One</li><li>Two</li></ul>", expected: true, category: "Valid (Attrs)", options: {} },
    { profile: "html", input: "<img src=\"a.png\"/>", expected: true, category: "Valid (Self-Close)", options: {} },
    { profile: "html", input: "<div><p>Crossed</div></p>", expected: false, category: "Crossed Tags", options: {} },
    { profile: "html", input: "<div><span>Open", expected: false, category: "Unclosed Tags", options: {} },
    { profile: "html", input: "<head>Bad</title>", expected: false, category: "Tag Mismatch", options: {} },
    { profile: "html", input: "</section>", expected: false, category: "Extra Closing", options: {} },

    // Balanced a^n b^n (DPDA)
    { profile: "anbn", input: "ab", expected: true, category: "Valid (n=1)", options: {} },
    { profile: "anbn", input: "aaabbb", expected: true, category: "Valid (n=3)", options: {} },
    { profile: "anbn", input: "aaaaabbbbb", expected: true, category: "Valid (n=5)", options: {} },
    { profile: "anbn", input: "", expected: false, category: "Edge (n=0)", options: {} },
    { profile: "anbn", input: "aabbb", expected: false, category: "More b's", options: {} },
    { profile: "anbn", input: "aaaabb", expected: false, category: "More a's", options: {} },
    { profile: "anbn", input: "abab", expected: false, category: "Wrong Order", options: {} },

    // Even Palindrome ww^R (NPDA)
    { profile: "palindrome", input: "", expected: true, category: "Edge (ε)", options: {} },
    { profile: "palindrome", input: "aa", expected: true, category: "Valid (len=2)", options: {} },
    { profile: "palindrome", input: "abba", expected: true, category: "Valid (len=4)", options: {} },
    { profile: "palindrome", input: "aabbaa", expected: true, category: "Valid (len=6)", options: {} },
    { profile: "palindrome", input: "aba", expected: false, category: "Odd Length", options: {} },
    { profile: "palindrome", input: "abab", expected: false, category: "Not Palindrome", options: {} },
    { profile: "palindrome", input: "abca", expected: false, category: "Invalid Symbol", options: {} },
  ];

  global.PDA_TEST_CASES = TEST_CASES;
})(window);
