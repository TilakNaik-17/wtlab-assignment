/**
 * js/visualizers.js
 * Pure DOM + SVG renderers for the PDA State Transition Diagram, Input Tape,
 * Animated LIFO Stack, and Recursive Parse / Nesting Tree.
 */

(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function svgEl(tag, attrs = {}, textContent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    if (textContent !== null) el.textContent = textContent;
    return el;
  }

  function renderStateDiagram(container, def, activeState, activeRuleId) {
    container.innerHTML = "";
    const d = def.diagram;
    const svg = svgEl("svg", {
      viewBox: d.viewBox,
      role: "img",
      "aria-label": `${def.name} state transition diagram`,
    });

    const defs = svgEl("defs");
    const mkDefault = svgEl("marker", {
      id: "arrow-default",
      viewBox: "0 0 10 10",
      refX: "8.5",
      refY: "5",
      markerWidth: "6",
      markerHeight: "6",
      orient: "auto-start-reverse",
    });
    mkDefault.appendChild(svgEl("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "#94a3b8" }));

    const mkActive = svgEl("marker", {
      id: "arrow-active",
      viewBox: "0 0 10 10",
      refX: "8.5",
      refY: "5",
      markerWidth: "6.5",
      markerHeight: "6.5",
      orient: "auto-start-reverse",
    });
    mkActive.appendChild(svgEl("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "#d97706" }));

    defs.appendChild(mkDefault);
    defs.appendChild(mkActive);
    svg.appendChild(defs);

    // Edges first so nodes sit cleanly on top
    for (const edge of d.edges) {
      const isEdgeActive =
        activeRuleId &&
        (edge.id === activeRuleId ||
          (Array.isArray(edge.matchRules) && edge.matchRules.includes(activeRuleId)));
      const g = svgEl("g", { class: `trans-edge${isEdgeActive ? " active" : ""}` });
      const pathD = edge.arcPath || edge.path;
      g.appendChild(
        svgEl("path", {
          d: pathD,
          "marker-end": isEdgeActive ? "url(#arrow-active)" : "url(#arrow-default)",
        })
      );

      // Subtle pill background behind edge label for legibility
      const labelLen = edge.label.length;
      const boxW = Math.max(54, labelLen * 6.1 + 10);
      g.appendChild(
        svgEl("rect", {
          x: edge.labelX - boxW / 2,
          y: edge.labelY - 10,
          width: boxW,
          height: 16,
          rx: 5,
          fill: isEdgeActive ? "#fffbeb" : "#f8fafc",
          stroke: isEdgeActive ? "#fcd34d" : "transparent",
          "stroke-width": 1,
        })
      );
      g.appendChild(
        svgEl(
          "text",
          {
            x: edge.labelX,
            y: edge.labelY + 1,
            "text-anchor": "middle",
          },
          edge.label
        )
      );
      svg.appendChild(g);
    }

    // Nodes
    const R = 32;
    for (const node of d.nodes) {
      const isActive = node.id === activeState;
      const cls = ["state-node"];
      if (node.isAccept) cls.push("accept");
      if (isActive) cls.push("active");

      const g = svgEl("g", { class: cls.join(" ") });

      if (node.isStart) {
        g.appendChild(
          svgEl("path", {
            d: `M ${node.x - 66} ${node.y} L ${node.x - R - 4} ${node.y}`,
            fill: "none",
            stroke: "#475569",
            "stroke-width": 2.2,
            "marker-end": "url(#arrow-default)",
          })
        );
        g.appendChild(
          svgEl(
            "text",
            {
              x: node.x - 54,
              y: node.y - 9,
              "font-size": 9.5,
              fill: "#475569",
              "text-anchor": "middle",
              "font-weight": 700,
            },
            "Start"
          )
        );
      }

      g.appendChild(svgEl("circle", { cx: node.x, cy: node.y, r: R, class: "main-ring" }));
      if (node.isAccept) {
        g.appendChild(svgEl("circle", { cx: node.x, cy: node.y, r: R - 6, class: "inner-ring" }));
      }
      g.appendChild(svgEl("text", { x: node.x, y: node.y, class: "node-label" }, node.label));
      g.appendChild(svgEl("text", { x: node.x, y: node.y + R + 14, class: "node-role" }, node.role));
      svg.appendChild(g);
    }

    container.appendChild(svg);
  }

  function renderTape(container, tokens, activeIndex, metaEl, note) {
    container.innerHTML = "";
    const metaParts = [`Tokens: ${tokens.length}`, `Head: ${Math.min(activeIndex, tokens.length)}`];
    if (note) metaParts.push(note);
    metaEl.textContent = metaParts.join(" · ");

    tokens.forEach((tok, idx) => {
      const cell = document.createElement("div");
      cell.className = "tape-cell";
      if (idx < activeIndex) cell.classList.add("consumed");
      else if (idx === activeIndex) cell.classList.add("active");

      const val = document.createElement("div");
      val.className = "tape-cell-val";
      val.textContent = tok.display;

      const type = document.createElement("div");
      type.className = "tape-cell-type";
      type.textContent = tok.type;

      cell.appendChild(val);
      cell.appendChild(type);
      container.appendChild(cell);
    });

    // End-of-input marker cell
    const eof = document.createElement("div");
    eof.className = "tape-cell eof";
    if (activeIndex >= tokens.length) eof.classList.add("active");
    const eofVal = document.createElement("div");
    eofVal.className = "tape-cell-val";
    eofVal.textContent = "ε";
    const eofType = document.createElement("div");
    eofType.className = "tape-cell-type";
    eofType.textContent = "EOF";
    eof.appendChild(eofVal);
    eof.appendChild(eofType);
    container.appendChild(eof);
  }

  function renderStack(container, stack, op) {
    container.innerHTML = "";
    stack.forEach((sym, idx) => {
      const item = document.createElement("div");
      item.className = "stack-item";
      if (idx === 0) item.classList.add("sentinel");
      if (idx === stack.length - 1) {
        item.classList.add("top-item");
        if (op === "PUSH") item.classList.add("op-push");
        else if (op === "POP" || op === "ACCEPT") item.classList.add("op-match");
      }
      item.textContent = sym;
      container.appendChild(item);
    });
  }

  function renderParseTree(container, tree, accepted, noteEl) {
    container.innerHTML = "";
    if (!accepted || !tree) {
      noteEl.textContent = accepted
        ? "No nesting tree generated for this input."
        : "Parse / nesting tree is generated when the input string is accepted by the PDA.";
      const empty = document.createElement("p");
      empty.className = "muted-small";
      empty.textContent = accepted
        ? "Empty string (ε) produces the trivial root node."
        : "Fix the input syntax (or try a valid sample chip) to visualize its recursive tree.";
      container.appendChild(empty);
      return;
    }

    noteEl.textContent =
      "Recursive hierarchy reconstructed from the accepted derivation (root at top, terminal tokens at leaves).";

    const NODE_W = 76;
    const NODE_H = 30;
    const H_GAP = 16;
    const V_GAP = 54;

    function measure(node) {
      if (!node.children || node.children.length === 0) {
        node._width = Math.max(NODE_W, node.label.length * 7.8 + 20);
        return node._width;
      }
      let total = 0;
      node.children.forEach((c, i) => {
        total += measure(c);
        if (i < node.children.length - 1) total += H_GAP;
      });
      const selfW = Math.max(NODE_W, node.label.length * 7.8 + 20);
      node._width = Math.max(selfW, total);
      return node._width;
    }

    let maxY = 0;
    function assignPos(node, xLeft, depth) {
      node._x = xLeft + node._width / 2;
      node._y = 28 + depth * V_GAP;
      maxY = Math.max(maxY, node._y + NODE_H);
      if (!node.children || node.children.length === 0) return;
      let childrenW = 0;
      node.children.forEach((c, i) => {
        childrenW += c._width + (i < node.children.length - 1 ? H_GAP : 0);
      });
      let cursor = xLeft + (node._width - childrenW) / 2;
      for (const c of node.children) {
        assignPos(c, cursor, depth + 1);
        cursor += c._width + H_GAP;
      }
    }

    const totalW = measure(tree);
    assignPos(tree, 20, 0);

    const svgW = Math.max(360, totalW + 40);
    const svgH = Math.max(140, maxY + 26);

    const svg = svgEl("svg", {
      viewBox: `0 0 ${svgW} ${svgH}`,
      width: Math.min(svgW, 920),
      height: svgH,
      style: "max-width: 100%; height: auto;",
      role: "img",
      "aria-label": "Recursive parse tree",
    });

    function drawEdges(node) {
      if (!node.children) return;
      for (const c of node.children) {
        svg.appendChild(
          svgEl("line", {
            x1: node._x,
            y1: node._y + NODE_H / 2,
            x2: c._x,
            y2: c._y - NODE_H / 2,
            stroke: "#94a3b8",
            "stroke-width": 1.6,
          })
        );
        drawEdges(c);
      }
    }

    const COLOR_MAP = {
      root: { fill: "#eef2ff", stroke: "#4f46e5", text: "#312e81" },
      group: { fill: "#eff6ff", stroke: "#2563eb", text: "#1e3a8a" },
      op: { fill: "#fffbeb", stroke: "#d97706", text: "#92400e" },
      leaf: { fill: "#ecfdf5", stroke: "#059669", text: "#065f46" },
    };

    function drawNodes(node) {
      const style = COLOR_MAP[node.kind] || COLOR_MAP.leaf;
      const w = Math.max(48, node.label.length * 7.8 + 18);
      svg.appendChild(
        svgEl("rect", {
          x: node._x - w / 2,
          y: node._y - NODE_H / 2,
          width: w,
          height: NODE_H,
          rx: node.kind === "leaf" ? 14 : 7,
          fill: style.fill,
          stroke: style.stroke,
          "stroke-width": 1.7,
        })
      );
      svg.appendChild(
        svgEl(
          "text",
          {
            x: node._x,
            y: node._y + 4,
            "text-anchor": "middle",
            "font-family": "JetBrains Mono, Consolas, monospace",
            "font-size": 11.5,
            "font-weight": 700,
            fill: style.text,
          },
          node.label
        )
      );
      if (node.children) node.children.forEach(drawNodes);
    }

    drawEdges(tree);
    drawNodes(tree);
    container.appendChild(svg);
  }

  global.PDAVisualizers = {
    renderStateDiagram,
    renderTape,
    renderStack,
    renderParseTree,
  };
})(window);
