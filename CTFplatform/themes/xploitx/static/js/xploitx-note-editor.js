/**
 * XPLOITX Advanced Tactical Note Editor
 * Replaces traditional EasyMDE markdown boxes with a modern Notion/Obsidian-style
 * note editor featuring Write/Split/Preview modes, slash commands (/), tables,
 * checklists, callouts, keyboard shortcuts, and real-time textarea/CodeMirror sync.
 */
(function () {
  'use strict';

  const SLASH_BLOCKS = [
    { key: 'h1', icon: 'fa-heading', label: 'Heading 1', insert: '# ' },
    { key: 'h2', icon: 'fa-heading', label: 'Heading 2', insert: '## ' },
    { key: 'todo', icon: 'fa-check-square', label: 'Checklist', insert: '- [ ] ' },
    { key: 'code', icon: 'fa-code', label: 'Code Block', insert: '```\n\n```', cursorOffset: 4 },
    { key: 'table', icon: 'fa-table', label: 'Table (3x3)', insert: '| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Data | Data | Data |\n' },
    { key: 'callout', icon: 'fa-bolt', label: 'Intel Callout', insert: '> **INTEL:** ' },
    { key: 'divider', icon: 'fa-minus', label: 'Divider', insert: '\n---\n' }
  ];

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderMarkdownPreview(md) {
    if (!md || !md.trim()) {
      return '<div class="wz-note-empty">Nothing to preview yet. Start writing notes...</div>';
    }

    const codeBlocks = [];
    let text = md.replace(/```([\w-]*)\n([\s\S]*?)```/g, function (_m, lang, code) {
      const idx = codeBlocks.length;
      codeBlocks.push(
        `<pre class="wz-note-pre"><code class="language-${escapeHtml(lang || 'text')}">${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`
      );
      return `@@CODEBLOCK_${idx}@@`;
    });

    const lines = text.split(/\r?\n/);
    const out = [];
    let inUl = false;
    let inOl = false;
    let inTable = false;
    let tableHeaderDone = false;

    function closeLists() {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (inTable) { out.push('</tbody></table></div>'); inTable = false; tableHeaderDone = false; }
    }

    function inlineFormat(s) {
      let e = escapeHtml(s);
      e = e.replace(/`([^`]+)`/g, '<code class="wz-note-inline-code">$1</code>');
      e = e.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g, '<img src="$2" alt="$1" class="wz-note-img">');
      e = e.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
      e = e.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      e = e.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      e = e.replace(/~~([^~]+)~~/g, '<del>$1</del>');
      return e;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (/^@@CODEBLOCK_(\d+)@@$/.test(line.trim())) {
        closeLists();
        const idx = parseInt(line.trim().match(/^@@CODEBLOCK_(\d+)@@$/)[1], 10);
        out.push(codeBlocks[idx]);
        continue;
      }

      if (/^\s*---+\s*$/.test(line)) {
        closeLists();
        out.push('<hr class="wz-note-hr">');
        continue;
      }

      const hMatch = line.match(/^(#{1,3})\s+(.*)$/);
      if (hMatch) {
        closeLists();
        const level = hMatch[1].length;
        out.push(`<h${level} class="wz-note-h${level}">${inlineFormat(hMatch[2])}</h${level}>`);
        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        closeLists();
        out.push(`<blockquote class="wz-note-quote">${inlineFormat(line.replace(/^\s*>\s?/, ''))}</blockquote>`);
        continue;
      }

      // Table row
      if (/^\s*\|.*\|\s*$/.test(line)) {
        const cells = line.trim().slice(1, -1).split('|').map(c => c.trim());
        if (cells.every(c => /^:?-{2,}:?$/.test(c))) {
          continue;
        }
        if (!inTable) {
          closeLists();
          inTable = true;
          tableHeaderDone = false;
          out.push('<div class="table-responsive"><table class="table table-sm wz-note-table"><thead><tr>');
          cells.forEach(c => out.push(`<th>${inlineFormat(c)}</th>`));
          out.push('</tr></thead><tbody>');
          tableHeaderDone = true;
        } else {
          out.push('<tr>');
          cells.forEach(c => out.push(`<td>${inlineFormat(c)}</td>`));
          out.push('</tr>');
        }
        continue;
      }

      // Checklist item
      const todoMatch = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/);
      if (todoMatch) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (inTable) { out.push('</tbody></table></div>'); inTable = false; }
        if (!inUl) { out.push('<ul class="wz-note-list wz-note-checklist">'); inUl = true; }
        const checked = todoMatch[1].toLowerCase() === 'x';
        out.push(`<li><input type="checkbox" disabled ${checked ? 'checked' : ''}> <span>${inlineFormat(todoMatch[2])}</span></li>`);
        continue;
      }

      // Bullet list
      const ulMatch = line.match(/^\s*[-*+]\s+(.*)$/);
      if (ulMatch) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (inTable) { out.push('</tbody></table></div>'); inTable = false; }
        if (!inUl) { out.push('<ul class="wz-note-list">'); inUl = true; }
        out.push(`<li>${inlineFormat(ulMatch[1])}</li>`);
        continue;
      }

      // Numbered list
      const olMatch = line.match(/^\s*\d+\.\s+(.*)$/);
      if (olMatch) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (inTable) { out.push('</tbody></table></div>'); inTable = false; }
        if (!inOl) { out.push('<ol class="wz-note-list">'); inOl = true; }
        out.push(`<li>${inlineFormat(olMatch[1])}</li>`);
        continue;
      }

      closeLists();
      if (!line.trim()) {
        out.push('<div class="wz-note-spacer"></div>');
      } else {
        out.push(`<p class="wz-note-p">${inlineFormat(line)}</p>`);
      }
    }

    closeLists();
    return out.join('\n');
  }

  function syncToTarget(textarea, value) {
    textarea.value = value;

    // Sync to EasyMDE's CodeMirror if EasyMDE already attached to this textarea
    const container = textarea.nextElementSibling;
    if (container && container.classList.contains('EasyMDEContainer')) {
      const cmEl = container.querySelector('.CodeMirror');
      if (cmEl && cmEl.CodeMirror && cmEl.CodeMirror.getValue() !== value) {
        cmEl.CodeMirror.setValue(value);
      }
    }

    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function upgradeTextarea(textarea) {
    if (!textarea || textarea.dataset.wzNoteUpgraded === '1') return;
    textarea.dataset.wzNoteUpgraded = '1';

    // Hide raw textarea and any EasyMDEContainer
    textarea.style.display = 'none';
    const nextEl = textarea.nextElementSibling;
    if (nextEl && nextEl.classList.contains('EasyMDEContainer')) {
      nextEl.style.display = 'none';
      const cmEl = nextEl.querySelector('.CodeMirror');
      if (cmEl && cmEl.CodeMirror) {
        const cmVal = cmEl.CodeMirror.getValue();
        if (cmVal && !textarea.value) {
          textarea.value = cmVal;
        }
      }
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'wz-note-editor';
    wrapper.innerHTML = `
      <div class="wz-note-topbar">
        <div class="wz-note-brand">
          <span class="wz-note-dot"></span>
          <span>TACTICAL NOTEBOOK</span>
        </div>
        <div class="wz-note-modes" role="tablist">
          <button type="button" class="wz-note-mode active" data-mode="write"><i class="fas fa-pen-nib me-1"></i>Write</button>
          <button type="button" class="wz-note-mode" data-mode="split"><i class="fas fa-columns me-1"></i>Split</button>
          <button type="button" class="wz-note-mode" data-mode="preview"><i class="fas fa-eye me-1"></i>Preview</button>
        </div>
      </div>

      <div class="wz-note-toolbar">
        <button type="button" data-act="h1" title="Heading 1">H1</button>
        <button type="button" data-act="h2" title="Heading 2">H2</button>
        <button type="button" data-act="h3" title="Heading 3">H3</button>
        <span class="wz-note-sep"></span>
        <button type="button" data-act="bold" title="Bold (Ctrl+B)"><i class="fas fa-bold"></i></button>
        <button type="button" data-act="italic" title="Italic (Ctrl+I)"><i class="fas fa-italic"></i></button>
        <button type="button" data-act="strike" title="Strikethrough"><i class="fas fa-strikethrough"></i></button>
        <button type="button" data-act="code" title="Inline Code"><i class="fas fa-code"></i></button>
        <span class="wz-note-sep"></span>
        <button type="button" data-act="ul" title="Bullet List"><i class="fas fa-list-ul"></i></button>
        <button type="button" data-act="ol" title="Numbered List"><i class="fas fa-list-ol"></i></button>
        <button type="button" data-act="todo" title="Checklist"><i class="fas fa-tasks"></i></button>
        <button type="button" data-act="quote" title="Quote"><i class="fas fa-quote-left"></i></button>
        <button type="button" data-act="callout" title="Intel Callout"><i class="fas fa-bolt"></i></button>
        <span class="wz-note-sep"></span>
        <button type="button" data-act="codeblock" title="Code Block"><i class="fas fa-file-code"></i></button>
        <button type="button" data-act="table" title="Insert Table"><i class="fas fa-table"></i></button>
        <button type="button" data-act="link" title="Insert Link (Ctrl+K)"><i class="fas fa-link"></i></button>
        <button type="button" data-act="image" title="Insert Image"><i class="fas fa-image"></i></button>
        <button type="button" data-act="hr" title="Horizontal Divider"><i class="fas fa-minus"></i></button>
        <button type="button" data-act="fullscreen" class="ms-auto" title="Toggle Fullscreen"><i class="fas fa-expand"></i></button>
      </div>

      <div class="wz-note-workspace mode-write">
        <div class="wz-note-input-wrap">
          <textarea class="wz-note-textarea" spellcheck="true" placeholder="Write challenge briefing or notes... Tip: Type '/' at the start of a line for quick blocks."></textarea>
          <div class="wz-slash-menu" style="display: none;"></div>
        </div>
        <div class="wz-note-preview"></div>
      </div>

      <div class="wz-note-footer">
        <span class="wz-note-stats">0 words • 0 chars • 1 line</span>
        <span class="wz-note-hint">Tip: Type <code>/</code> for blocks • <code>Ctrl+B</code> Bold • <code>Ctrl+I</code> Italic</span>
        <span class="wz-note-sync"><i class="fas fa-check-circle me-1"></i>SYNCED</span>
      </div>
    `;

    // Insert after EasyMDEContainer if present, else after textarea
    const anchor = (nextEl && nextEl.classList.contains('EasyMDEContainer')) ? nextEl : textarea;
    anchor.parentNode.insertBefore(wrapper, anchor.nextSibling);

    const noteInput = wrapper.querySelector('.wz-note-textarea');
    const previewEl = wrapper.querySelector('.wz-note-preview');
    const workspace = wrapper.querySelector('.wz-note-workspace');
    const statsEl = wrapper.querySelector('.wz-note-stats');
    const slashMenu = wrapper.querySelector('.wz-slash-menu');

    noteInput.value = textarea.value || '';

    function updateStatsAndPreview() {
      const val = noteInput.value;
      const words = val.trim() ? val.trim().split(/\s+/).length : 0;
      const lines = val ? val.split(/\r?\n/).length : 1;
      statsEl.textContent = `${words} word${words === 1 ? '' : 's'} • ${val.length} chars • ${lines} line${lines === 1 ? '' : 's'}`;
      if (!workspace.classList.contains('mode-write')) {
        previewEl.innerHTML = renderMarkdownPreview(val);
      }
    }

    function applyWrap(prefix, suffix, placeholder) {
      const start = noteInput.selectionStart;
      const end = noteInput.selectionEnd;
      const val = noteInput.value;
      const selected = val.slice(start, end) || placeholder;
      const updated = val.slice(0, start) + prefix + selected + suffix + val.slice(end);
      noteInput.value = updated;
      noteInput.focus();
      noteInput.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
      syncToTarget(textarea, updated);
      updateStatsAndPreview();
    }

    function applyLinePrefix(prefix) {
      const start = noteInput.selectionStart;
      const val = noteInput.value;
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      const updated = val.slice(0, lineStart) + prefix + val.slice(lineStart);
      noteInput.value = updated;
      noteInput.focus();
      noteInput.setSelectionRange(start + prefix.length, start + prefix.length);
      syncToTarget(textarea, updated);
      updateStatsAndPreview();
    }

    function insertBlock(snippet, cursorOffset) {
      const start = noteInput.selectionStart;
      const end = noteInput.selectionEnd;
      const val = noteInput.value;
      const updated = val.slice(0, start) + snippet + val.slice(end);
      noteInput.value = updated;
      noteInput.focus();
      const pos = typeof cursorOffset === 'number' ? start + cursorOffset : start + snippet.length;
      noteInput.setSelectionRange(pos, pos);
      syncToTarget(textarea, updated);
      updateStatsAndPreview();
    }

    // Build slash menu
    slashMenu.innerHTML = SLASH_BLOCKS.map(b =>
      `<button type="button" class="wz-slash-item" data-slash="${b.key}"><i class="fas ${b.icon} me-2"></i>${b.label}</button>`
    ).join('');

    slashMenu.addEventListener('click', (e) => {
      const btn = e.target.closest('.wz-slash-item');
      if (!btn) return;
      const block = SLASH_BLOCKS.find(b => b.key === btn.dataset.slash);
      if (!block) return;

      // Remove the '/' at current line start
      const pos = noteInput.selectionStart;
      const val = noteInput.value;
      const lineStart = val.lastIndexOf('\n', pos - 1) + 1;
      if (val.slice(lineStart, pos) === '/') {
        noteInput.value = val.slice(0, lineStart) + val.slice(pos);
        noteInput.setSelectionRange(lineStart, lineStart);
      }
      slashMenu.style.display = 'none';
      insertBlock(block.insert, block.cursorOffset);
    });

    noteInput.addEventListener('input', () => {
      syncToTarget(textarea, noteInput.value);
      updateStatsAndPreview();

      // Show slash menu if user typed '/' at start of line
      const pos = noteInput.selectionStart;
      const lineStart = noteInput.value.lastIndexOf('\n', pos - 1) + 1;
      if (noteInput.value.slice(lineStart, pos) === '/') {
        slashMenu.style.display = 'flex';
      } else {
        slashMenu.style.display = 'none';
      }
    });

    noteInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        slashMenu.style.display = 'none';
      } else if (e.key === 'Tab') {
        e.preventDefault();
        insertBlock('  ');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        applyWrap('**', '**', 'bold text');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        applyWrap('*', '*', 'italic text');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        applyWrap('[', '](https://)', 'link text');
      }
    });

    wrapper.querySelectorAll('.wz-note-mode').forEach(btn => {
      btn.addEventListener('click', () => {
        wrapper.querySelectorAll('.wz-note-mode').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        workspace.classList.remove('mode-write', 'mode-split', 'mode-preview');
        workspace.classList.add(`mode-${btn.dataset.mode}`);
        updateStatsAndPreview();
      });
    });

    wrapper.querySelector('.wz-note-toolbar').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'h1') applyLinePrefix('# ');
      else if (act === 'h2') applyLinePrefix('## ');
      else if (act === 'h3') applyLinePrefix('### ');
      else if (act === 'bold') applyWrap('**', '**', 'bold text');
      else if (act === 'italic') applyWrap('*', '*', 'italic text');
      else if (act === 'strike') applyWrap('~~', '~~', 'strikethrough');
      else if (act === 'code') applyWrap('`', '`', 'code');
      else if (act === 'ul') applyLinePrefix('- ');
      else if (act === 'ol') applyLinePrefix('1. ');
      else if (act === 'todo') applyLinePrefix('- [ ] ');
      else if (act === 'quote') applyLinePrefix('> ');
      else if (act === 'callout') applyLinePrefix('> **INTEL:** ');
      else if (act === 'codeblock') insertBlock('\n```text\n// paste code or output here\n```\n', 9);
      else if (act === 'table') insertBlock('\n| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Value 1 | Value 2 | Value 3 |\n');
      else if (act === 'link') applyWrap('[', '](https://)', 'link text');
      else if (act === 'image') applyWrap('![', '](https://)', 'alt text');
      else if (act === 'hr') insertBlock('\n---\n');
      else if (act === 'fullscreen') {
        wrapper.classList.toggle('wz-note-fullscreen');
        const icon = btn.querySelector('i');
        if (icon) {
          icon.classList.toggle('fa-expand');
          icon.classList.toggle('fa-compress');
        }
      }
    });

    updateStatsAndPreview();
  }

  function scanAndUpgrade() {
    document.querySelectorAll('textarea.markdown').forEach(ta => {
      upgradeTextarea(ta);
    });
  }

  function init() {
    // Run after EasyMDE in main.js has mounted (and watch for dynamic modals/tabs)
    setTimeout(scanAndUpgrade, 80);
    setTimeout(scanAndUpgrade, 350);

    const observer = new MutationObserver(() => {
      scanAndUpgrade();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
