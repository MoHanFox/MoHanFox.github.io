(() => {
    const article = document.querySelector('.blog-article');
    if (!article) return;
    const bar = document.querySelector('.outline-bar');
    const links = [...document.querySelectorAll('.blog-toc-link')];
    const headings = links.length ? links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))))
        .filter(h => h && article.contains(h)) : [...article.querySelectorAll('h2,h3,h4,h5,h6')];

    const badge = document.createElement('div');
    badge.className = 'reading-badge';
    const name = document.createElement('span');
    const ring = document.createElement('i');
    ring.className = 'reading-ring';
    ring.setAttribute('role', 'progressbar');
    badge.append(name);
    document.body.append(badge);

    function mount() {
        const inline = bar && !bar.hidden;
        badge.hidden = inline;
        if (inline) bar.querySelector('strong').after(ring);
        else badge.prepend(ring);
        update();
    }

    function update() {
        const box = article.getBoundingClientRect();
        const bottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
        const line = 120;
        let index = 0;
        while (index + 1 < headings.length && (bottom || headings[index + 1].getBoundingClientRect().top <= line)) index++;
        const current = headings[index];
        const title = current ? current.textContent.trim() || '全文' : '全文';
        const start = current ? current.getBoundingClientRect().top : box.top;
        const end = headings[index + 1]?.getBoundingClientRect().top ?? box.bottom;
        const complete = bottom || (!headings[index + 1] && box.bottom <= innerHeight - (bar?.offsetHeight || 0));
        const percent = complete ? 100 : Math.min(99, Math.max(0, Math.floor(100 * (line - start) / Math.max(1, end - start))));
        if (name.textContent !== title) name.textContent = title;
        const label = title + ' · ' + percent + '%';
        if (badge.title === label) return;
        badge.title = ring.title = label;
        ring.setAttribute('aria-label', title + '阅读进度');
        ring.setAttribute('aria-valuenow', percent);
        ring.style.setProperty('--read', percent + '%');
    }

    if (bar) new MutationObserver(mount).observe(bar, { attributes:true, attributeFilter:['hidden'] });
    function alignBadge() {
        const box = article.getBoundingClientRect();
        badge.style.setProperty('--reading-center', (box.left + box.width / 2) + 'px');
    }
    const layout = new ResizeObserver(() => {
        alignBadge();
        update();
    });
    layout.observe(document.body);
    layout.observe(article);
    alignBadge();
    window.addEventListener('scroll', update, {passive:true});
    window.addEventListener('resize', update);
    window.addEventListener('pageshow', update);
    mount();
})();
