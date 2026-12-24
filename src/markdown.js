/* Il markdown dell'assistente diventa elementi veri, costruiti uno per uno: il testo del modello
   non viene MAI interpretato come HTML, e le immagini diventano semplici collegamenti. */
const markdown = (function () {
  const el = (tag, figli) => { const e = document.createElement(tag); if (figli != null) e.append(...[].concat(figli)); return e; };
  const sicuro = u => /^(https?:|mailto:)/i.test(u.trim()) ? u.trim() : null;
  const collegamento = (testo, url) => {
    const a = el('a', testo); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = url; return a;
  };
  const INLINE = /(`+)([\s\S]*?)\1|!?\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*<?([^\s)>]+)>?(?:\s+"[^"]*")?\s*\)|(\*\*|__)(?=\S)([\s\S]*?\S)\5|(~~)(?=\S)([\s\S]*?\S)~~|\*(?=[^\s*])([^*]*[^\s*])\*|(?<![\w])_(?=\S)([^_]*\S)_(?![\w])|<?(https?:\/\/[^\s<>)\]]*[^\s<>)\].,;:!?])>?|\\([\\`*_{}\[\]()#+\-.!|>~])/;
  function inline(testo) {
    const fuori = [];
    let resto = testo, m;
    while ((m = INLINE.exec(resto))) {
      if (m.index) fuori.push(resto.slice(0, m.index));
      if (m[1]) fuori.push(el('code', m[2]));
      else if (m[4] !== undefined) { const u = sicuro(m[4]); fuori.push(u ? collegamento(inline(m[3] || u), u) : m[0]); }
      else if (m[5]) fuori.push(el('strong', inline(m[6])));
      else if (m[7]) fuori.push(el('del', inline(m[8])));
      else if (m[9] !== undefined) fuori.push(el('em', inline(m[9])));
      else if (m[10] !== undefined) fuori.push(el('em', inline(m[10])));
      else if (m[11]) fuori.push(collegamento(m[11], m[11]));
      else fuori.push(m[12]);
      resto = resto.slice(m.index + m[0].length);
    }
    if (resto) fuori.push(resto);
    return fuori;
  }
  const celle = r => r.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim());
  const SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/, VOCE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const inizioBlocco = (r, dopo) => /^\s*(```|~~~|#{1,6}\s|>|([-*_])\s*(\2\s*){2,}$)/.test(r) || VOCE.test(r) || (r.includes('|') && SEP.test(dopo || ''));
  function blocchi(righe) {
    const fuori = [];
    for (let i = 0; i < righe.length;) {
      const r = righe[i];
      let m;
      if (!r.trim()) i++;
      else if ((m = r.match(/^\s*(```|~~~)/))) {
        const codice = []; for (i++; i < righe.length && !righe[i].trim().startsWith(m[1]); i++) codice.push(righe[i]);
        i++; fuori.push(el('pre', el('code', codice.join('\n'))));
      } else if ((m = r.match(/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/))) { fuori.push(el('h' + Math.min(6, m[1].length + 2), inline(m[2]))); i++; }
      else if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(r)) { fuori.push(el('hr')); i++; }
      else if (r.includes('|') && SEP.test(righe[i + 1] || '')) {
        const allinea = celle(righe[i + 1]).map(c => /^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : '');
        const riga = (testo, tag) => el('tr', celle(testo).map((c, k) => { const e = el(tag, inline(c)); if (allinea[k]) e.style.textAlign = allinea[k]; return e; }));
        const corpo = []; const testa = riga(r, 'th');
        for (i += 2; i < righe.length && righe[i].includes('|') && righe[i].trim(); i++) corpo.push(riga(righe[i], 'td'));
        const t = el('div', el('table', [el('thead', testa), el('tbody', corpo)])); t.className = 'tab'; fuori.push(t);
      } else if (/^\s*>/.test(r)) {
        const dentro = []; for (; i < righe.length && /^\s*>/.test(righe[i]); i++) dentro.push(righe[i].replace(/^\s*>\s?/, ''));
        fuori.push(el('blockquote', blocchi(dentro)));
      } else if ((m = r.match(VOCE))) {
        const rientro = m[1].length, numerato = /\d/.test(m[2]), lista = el(numerato ? 'ol' : 'ul');
        if (numerato) lista.start = parseInt(m[2], 10);
        while (i < righe.length) {
          const v = righe[i].match(VOCE);
          if (!v || v[1].length !== rientro || /\d/.test(v[2]) !== numerato) break;
          const testo = [v[3]], sotto = [];
          for (i++; i < righe.length && righe[i].trim(); i++) {
            const altra = righe[i].match(VOCE), dentro = righe[i].match(/^\s*/)[0].length > rientro;
            if (altra && altra[1].length <= rientro) break;
            if (dentro && (altra || sotto.length)) sotto.push(righe[i]); else if (!inizioBlocco(righe[i], righe[i + 1])) testo.push(righe[i].trim()); else break;
          }
          lista.append(el('li', [...inline(testo.join(' ')), ...blocchi(sotto)]));
          while (i < righe.length && !righe[i].trim() && VOCE.test(righe[i + 1] || '')) i++;
        }
        fuori.push(lista);
      } else {
        const testo = [r]; for (i++; i < righe.length && righe[i].trim() && !inizioBlocco(righe[i], righe[i + 1]); i++) testo.push(righe[i]);
        const p = el('p'); testo.forEach((t, k) => { if (k) p.append(el('br')); p.append(...inline(t.trim())); }); fuori.push(p);
      }
    }
    return fuori;
  }
  return (dove, testo) => { dove.classList.add('md'); dove.setAttribute('data-nt', ''); dove.replaceChildren(...blocchi(String(testo).replace(/\r/g, '').split('\n'))); return dove; };
})();
