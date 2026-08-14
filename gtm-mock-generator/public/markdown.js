// Minimal Markdown -> HTML renderer. Deliberately zero-dependency to match the
// rest of this tool (no build step, no npm packages). Supports the subset the
// guides actually use: headings, GFM tables, fenced code, lists (including
// blocks nested inside a list item), blockquotes, horizontal rules, and inline
// code/bold/italic/links.
//
// Source is HTML-escaped up front, so any raw HTML in a guide renders as
// literal text rather than executing.
(function (global) {
  var CODE = String.fromCharCode(0); // placeholder marking an extracted code span
  var STAR = String.fromCharCode(1); // placeholder for a backslash-escaped literal asterisk

  var ITEM_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  var FENCE_RE = /^(\s*)```(.*)$/;

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // Code spans are pulled out first so their contents never get mangled by the
  // emphasis/link passes below, then restored last.
  function inline(s) {
    var codes = [];

    var out = s.replace(/`([^`]+)`/g, function (m, c) {
      codes.push(c);
      return CODE + (codes.length - 1) + CODE;
    });

    out = out
      .replace(/\\\*/g, STAR)
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(new RegExp(STAR, 'g'), '*')
      .replace(new RegExp(CODE + '(\\d+)' + CODE, 'g'), function (m, n) {
        return '<code>' + codes[n] + '</code>';
      });

    return out;
  }

  function slugify(text) {
    return text
      .replace(/<[^>]+>/g, '')
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
  }

  function splitRow(row) {
    return row
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map(function (c) {
        return c.trim();
      });
  }

  function leadingSpaces(s) {
    var m = s.match(/^ */);
    return m[0].length;
  }

  // Remove the shallowest indentation shared by every non-blank line, so a
  // block lifted out of a list item parses as if it were top level.
  function dedent(lines) {
    var min = Infinity;
    lines.forEach(function (l) {
      if (l.trim()) min = Math.min(min, leadingSpaces(l));
    });
    if (!isFinite(min) || min === 0) return lines;
    return lines.map(function (l) {
      return l.slice(min);
    });
  }

  function isSeparator(line) {
    return !!line && /-/.test(line) && /^[\s:|-]+$/.test(line) && line.indexOf('|') !== -1;
  }

  // `headings` collects {level, text, id} as a side effect so callers can build
  // a table of contents without re-parsing.
  function renderBlocks(lines, headings) {
    var out = [];
    var para = [];
    var i = 0;

    function flushPara() {
      if (para.length) {
        out.push('<p>' + inline(para.join(' ')) + '</p>');
        para = [];
      }
    }

    while (i < lines.length) {
      var line = lines[i];

      // Fenced code. The opening fence may be indented (e.g. nested in a list),
      // in which case that indent is stripped from the body.
      var fence = line.match(FENCE_RE);
      if (fence) {
        flushPara();
        var indent = fence[1].length;
        var lang = fence[2].trim();
        var body = [];
        i++;
        while (i < lines.length && !FENCE_RE.test(lines[i])) {
          body.push(lines[i].slice(Math.min(indent, leadingSpaces(lines[i]))));
          i++;
        }
        i++; // consume the closing fence
        out.push(
          '<pre><code' + (lang ? ' class="lang-' + lang + '"' : '') + '>' + body.join('\n') + '</code></pre>'
        );
        continue;
      }

      if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
        flushPara();
        out.push('<hr />');
        i++;
        continue;
      }

      var h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        flushPara();
        var level = h[1].length;
        var id = slugify(h[2]);
        if (headings && level >= 2 && level <= 3) {
          headings.push({ level: level, text: h[2].replace(/[*`]/g, '').trim(), id: id });
        }
        out.push('<h' + level + ' id="' + id + '">' + inline(h[2].trim()) + '</h' + level + '>');
        i++;
        continue;
      }

      // A table needs a header row plus a |---|---| separator directly beneath.
      if (line.indexOf('|') !== -1 && isSeparator(lines[i + 1])) {
        flushPara();
        var head = splitRow(line);
        var aligns = splitRow(lines[i + 1]).map(function (c) {
          if (c.charAt(0) === ':' && c.charAt(c.length - 1) === ':') return 'center';
          return c.charAt(c.length - 1) === ':' ? 'right' : 'left';
        });
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].indexOf('|') !== -1 && lines[i].trim()) rows.push(splitRow(lines[i++]));

        var t = '<div class="table-wrap"><table><thead><tr>';
        head.forEach(function (c, n) {
          t += '<th style="text-align:' + (aligns[n] || 'left') + '">' + inline(c) + '</th>';
        });
        t += '</tr></thead><tbody>';
        rows.forEach(function (r) {
          t += '<tr>';
          head.forEach(function (_, n) {
            t += '<td style="text-align:' + (aligns[n] || 'left') + '">' + inline(r[n] || '') + '</td>';
          });
          t += '</tr>';
        });
        out.push(t + '</tbody></table></div>');
        continue;
      }

      if (/^>\s?/.test(line)) {
        flushPara();
        var quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ''));
        out.push('<blockquote>' + renderBlocks(quote, headings) + '</blockquote>');
        continue;
      }

      var li = line.match(ITEM_RE);
      if (li) {
        flushPara();
        var baseIndent = li[1].length;
        var ordered = /\d/.test(li[2]);
        var items = []; // each entry is the raw line buffer for one <li>
        var cur = null;

        while (i < lines.length) {
          var cl = lines[i];
          var m = cl.match(ITEM_RE);

          // A marker at the list's own indent starts the next item.
          if (m && m[1].length === baseIndent) {
            cur = [m[3]];
            items.push(cur);
            i++;
            continue;
          }

          // A blank line only stays inside the list if something below still
          // belongs to it — another item, or an indented continuation block.
          if (!cl.trim()) {
            var j = i;
            while (j < lines.length && !lines[j].trim()) j++;
            if (j >= lines.length) break;
            var nm = lines[j].match(ITEM_RE);
            var continues = (nm && nm[1].length === baseIndent) || leadingSpaces(lines[j]) > baseIndent;
            if (!continues) break;
            if (cur) cur.push('');
            i = j;
            continue;
          }

          // Anything indented deeper than the marker is part of the item —
          // a nested list, table, fenced block or extra paragraph.
          if (cur && leadingSpaces(cl) > baseIndent) {
            cur.push(cl);
            i++;
            continue;
          }

          break;
        }

        var tag = ordered ? 'ol' : 'ul';
        var rendered = items.map(function (content) {
          while (content.length && !content[content.length - 1].trim()) content.pop();

          if (content.length === 1) return '<li>' + inline(content[0]) + '</li>';

          // First line sits at the marker; the rest carry their own indent.
          var inner = renderBlocks([content[0]].concat(dedent(content.slice(1))), headings);
          // Unwrap the leading paragraph so simple items stay visually tight.
          inner = inner.replace(/^<p>([\s\S]*?)<\/p>\n?/, '$1\n');
          return '<li>' + inner + '</li>';
        });

        out.push('<' + tag + '>' + rendered.join('') + '</' + tag + '>');
        continue;
      }

      if (!line.trim()) {
        flushPara();
        i++;
        continue;
      }

      para.push(line.trim());
      i++;
    }

    flushPara();
    return out.join('\n');
  }

  function render(src) {
    var headings = [];
    var lines = escapeHtml(String(src).replace(/\r\n/g, '\n')).split('\n');
    return { html: renderBlocks(lines, headings), headings: headings };
  }

  global.Markdown = { render: render };
})(window);
