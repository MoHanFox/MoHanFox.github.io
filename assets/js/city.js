(() => {
    const panel = document.querySelector('.lang-panel');
    const city = panel?.querySelector('.lang-city');
    const rows = [...(panel?.querySelectorAll('li[data-lang]') || [])];
    if (!city || !rows.length) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const towers = [...city.querySelectorAll('g[data-lang]')];
    const tiles = [...city.querySelectorAll('[data-site]')];
    const arcs = [...panel.querySelectorAll('.lang-donut path')];
    const svg = (tag, attrs, parent) => {
        const node = document.createElementNS(city.namespaceURI, tag);
        for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
        parent.append(node);
        return node;
    };
    const center = el => {
        const b = el.getBBox();
        return [b.x+b.width/2,b.y+b.height/2];
    };
    const scenery = [];
    const trees = new Set(['0,2','1,5','2,0','4,1','4,5','5,4','0,4']);
    city.setAttribute('role','group');
    city.setAttribute('aria-label','代码城市，选择建筑查看语言分布');
    for (const tile of tiles) {
        const id = tile.dataset.site;
        const [x,y] = center(tile);
        const [a,b] = id.split(',').map(Number);
        const site = svg('g',{transform:'translate('+x+' '+y+')'},city);
        tile.after(site);
        const art = svg('g',{},site);
        if (trees.has(id)) {
            tile.setAttribute('fill','#dcefe9');
            art.innerHTML = '<path fill="#7797ad" d="M-2 2v-10h4V2z"/><path fill="#449e9e" d="M-9-5v-6h3v-6h3v-6h6v6h3v6h3v6z"/><path fill="#78cabb" d="M-9-5v-6h3v-6h3v-6h3v18z"/>';
        } else if (id === '2,2') {
            const hq = svg('a',{href:'https://github.com/MoHanFox',target:'_blank',rel:'noopener','aria-label':'MOHAN · GitHub'},art);
            hq.innerHTML = '<title>MOHAN · GitHub ↗</title><path fill="#94b3df" d="M-20 0v-36l20 11v36z"/><path fill="#607fb5" d="M0 11v-36l20-11V0z"/><path fill="#d6e7ff" d="M0-47l20 11L0-25l-20-11z"/><path stroke="#ecf7ff" stroke-width="2" d="M-16-25l12 7m-12 1l12 7m-12 1l12 7M4-18l12-7M4-10l12-7M4-2l12-7"/><image href="assets/img/halo.svg" x="-9" y="-46" width="18" height="18"/>';
        } else if (id === '3,4') {
            art.setAttribute('tabindex','0');
            art.setAttribute('role','button');
            art.setAttribute('aria-label','和小猫打招呼');
            art.classList.add('city-cat');
            art.innerHTML = '<title>喵！</title><path fill="#23334b" d="M-10-21h4v3h9v-3h4v13H4v8H-7v-8h-3zM3-5h7v-6h3v9H3z"/><path fill="white" d="M-7-15h3v3h-3zm9 0h3v3H2z"/><path fill="#518aff" d="M-7-8H5v3H-7z"/>';
            const heart = svg('path',{fill:'#fc6682',d:'M-5-31h4v2h2v-2h4v5l-5 5-5-5z',opacity:0},art);
            art.onclick = () => {
                heart.animate([{opacity:1},{opacity:0,transform:motion.matches?'none':'translateY(-18px)'}],850);
                if (!motion.matches) art.animate([{transform:'none'},{transform:'translateY(-10px)'},{transform:'none'}],360);
            };
            art.onkeydown = e => { if (['Enter',' '].includes(e.key)) {e.preventDefault();art.onclick();} };
        } else if (b === 3 || a === 1) {
            tile.setAttribute('fill','#cad6e7');
            svg('path',{stroke:'white','stroke-width':2,d:b===3?'M-14-8l9 5M5 3l9 5':'M-14 8l9-5M5-3l9-5'},art);
        } else { site.remove(); continue; }
        scenery.push(art);
    }
    // The roof and both walls grow together from the original footprint.
    for (const tower of towers) {
        const [x,y] = center(tower.lastElementChild);
        const floor = tower.getBBox().y + tower.getBBox().height - tower.lastElementChild.getBBox().height/2;
        tower.style.transformOrigin = x+'px '+floor+'px';
        for (let offset=6;offset<floor-y-4;offset+=10) {
            const side = svg('path',{d:'M-17 -9l13 7M4 -2l13 -7',transform:'translate('+x+' '+(y+12+offset)+')',
                stroke:'#dbedff','stroke-width':2,'stroke-dasharray':'3 2',opacity:'.34',fill:'none'},tower);
            side.style.pointerEvents='none';
        }
    }

    const donut = panel.querySelector('.lang-panel-donut');
    const readout = document.createElement('div');
    readout.className = 'city-readout';
    readout.innerHTML = '<strong></strong><span></span>';
    donut.append(readout);
    const detail = document.createElement('div');
    detail.className = 'city-detail';
    panel.append(detail);
    const total = rows.reduce((sum,r)=>sum+Number(r.dataset.bytes),0);
    const nodes = [...towers,...rows,...arcs];
    let pinned = '', current;
    const shares = rows.map(r=>r.querySelector('.lang-legend-share').textContent);
    function show(lang) {
        if (current === lang) return;
        current = lang;
        const i = rows.findIndex(r=>r.dataset.lang === lang);
        for (const node of nodes) {
            node.classList.toggle('city-muted',!!lang && node.dataset.lang !== lang);
            node.classList.toggle('city-selected',node.dataset.lang === lang);
        }
        readout.firstChild.textContent = i<0 ? 'GitHub' : shares[i];
        readout.lastChild.textContent = lang || '代码总量';
        detail.textContent = (lang || '全部语言') + '  ·  ' + (i<0?total:Number(rows[i].dataset.bytes)).toLocaleString('en-US') + ' B';
    }
    function toggle(lang) {
        pinned = pinned === lang ? '' : lang;
        rows.forEach(r=>r.setAttribute('aria-pressed',String(r.dataset.lang===pinned)));
        show(pinned);
    }
    for (const node of nodes) {
        const lang = node.dataset.lang;
        node.onpointerenter = e => { if(e.pointerType!=='touch') show(lang); };
        node.onpointerleave = () => show(pinned);
        node.onclick = () => toggle(lang);
        if (node.tagName === 'LI') {
            node.tabIndex = 0;
            node.setAttribute('role','button');
            node.setAttribute('aria-pressed','false');
            node.onfocus = () => show(lang);
            node.onblur = () => show(pinned);
            node.onkeydown = e => {
                if (['Enter',' '].includes(e.key)) { e.preventDefault(); toggle(lang); }
                if (e.key === 'Escape') toggle('');
            };
        }
    }
    show('');

    function enter() {
        if (motion.matches || !city.animate) return;
        const bounds = city.viewBox.baseVal;
        const delay = x => 520 * (x-bounds.x)/bounds.width;
        const wave = svg('g',{'pointer-events':'none'},city);
        const play = (el,frames,start,duration) => {
            const effect = el.animate(frames,{
            delay:start,duration,fill:'both',easing:'cubic-bezier(.22,.7,.25,1)'
            });
            effect.onfinish = () => { if (el.parentNode !== wave) effect.cancel(); };
        };
        for (const tile of tiles) {
            const [x,y] = center(tile);
            tile.style.transformOrigin = x+'px '+y+'px';
            play(tile,[{transform:'translateY(16px) scale(.09)',fill:'#488afb'},
                {transform:'scale(1.04)',offset:.84},{transform:'none'}], delay(x),480);
        }
        for (const art of scenery) play(art,[{opacity:0,transform:'translateY(-9px)'},{opacity:1,transform:'none'}],650,440);
        // A wave of blue points settles on the lots before construction.
        for (const tower of towers) {
            const [x] = center(tower);
            const y = tower.getBBox().y + tower.getBBox().height - 12;
            const dot = svg('circle',{cx:x,cy:y,r:2.6,fill:'#579eff'},wave);
            play(dot,[{opacity:0,transform:'translateY(32px)'},
                {opacity:1,offset:.45},{opacity:0,transform:'translateY(0)'}],delay(x),520);
            play(tower,[{transform:'scaleY(.02)',opacity:0},{transform:'scaleY(1.045)',opacity:1,offset:.78},
                {transform:'none',opacity:1}],350+delay(x),670);
        }
        const sweep = svg('rect',{x:bounds.x,y:bounds.y,width:3,height:bounds.height,fill:'#81d8ff'},wave);
        play(sweep,[{opacity:0,transform:'translateX(0)'},{opacity:.45,offset:.35},
            {opacity:0,transform:'translateX('+bounds.width+'px)'}],80,950);
        setTimeout(()=>wave.remove(),1100);
        let elapsed = 460;
        arcs.forEach((arc,i)=>{
            const duration = 100 + parseFloat(shares[i])*6;
            play(arc,[{strokeDasharray:'0 1'},{strokeDasharray:'1 1'}],elapsed,duration);
            elapsed+=duration;
        });
        const labels = rows.map(r=>r.querySelector('.lang-legend-share'));
        const start = performance.now();
        function count(now) {
            const t = Math.min(1,Math.max(0,(now-start-350)/1100));
            labels.forEach((el,i)=>el.textContent=t===1?shares[i]:(parseFloat(shares[i])*t).toFixed(1)+'%');
            if(t<1) requestAnimationFrame(count);
        }
        requestAnimationFrame(count);
    }
    const observer = new IntersectionObserver(([entry])=>{
        if (entry.isIntersecting) { observer.disconnect(); enter(); }
    },{threshold:.12});
    observer.observe(panel);
})();
