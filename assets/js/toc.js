/**
 * toc.js — 文章页右侧章节导航的滚动高亮
 *
 * 滚动高亮和窄屏底部章节导航。
 * 页面结构由构建脚本生成（见 scripts/build-blog.mjs 的 renderToc）。
 *
 * 为什么不用 IntersectionObserver：一屏内同时可见多个标题时，它给不出
 * 「现在读到哪一节」的单一答案，容易出现高亮跳来跳去。这里直接按
 * 「最后一个已越过视口上沿的标题」判定，简单且与人的阅读位置一致。
 */
(function () {
    'use strict';

    var toc = document.querySelector('[data-toc]');
    if (!toc) return;

    var links = Array.prototype.slice.call(toc.querySelectorAll('.blog-toc-link'));
    if (links.length < 2) return;

    // 提前取好锚点元素；构建时 id 与链接 href 同源，正常不会缺
    var targets = links
        .map(function (link) {
            var id = decodeURIComponent((link.getAttribute('href') || '').replace(/^#/, ''));
            var el = id ? document.getElementById(id) : null;
            return el ? { link: link, el: el } : null;
        })
        .filter(Boolean);

    if (targets.length < 2) return;

    var activeIndex = -1;
    const wide = matchMedia('(min-width: 1380px)');
    const marker = document.createComment('article outline');
    toc.before(marker);
    const bar = document.createElement('button');
    bar.className = 'outline-bar';
    bar.type = 'button';
    bar.setAttribute('aria-haspopup', 'dialog');
    bar.setAttribute('aria-controls', 'outline-sheet');
    bar.innerHTML = '<strong>☰ 目录</strong><span></span><small></small>';
    const sheet = document.createElement('dialog');
    sheet.id = 'outline-sheet';
    sheet.setAttribute('aria-label', '文章目录');
    sheet.innerHTML = '<button type="button" aria-label="关闭目录" autofocus>×</button>';
    document.body.append(bar, sheet);

    // Build the graph from the rendered row centers, including wrapped titles.
    const list = toc.querySelector('.blog-toc-list');
    const graph = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    graph.setAttribute('class','commit-graph');
    graph.setAttribute('aria-hidden','true');
    const runner = document.createElement('div');
    runner.className = 'toc-runner';
    runner.setAttribute('aria-hidden','true');
    runner.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges">
                    <path d="M1 9h2v3h3v2h3v-2h2v-2h2V3h2V1h7v2h2v5h-6v1h4v1h-5v2h3v3h-1v-1h-3v3h-2v2H7v-2H5v-1H3v-2H1Z"/>
                    <path fill="white" d="M16 3h2v2h-2z"/>
                    <path fill="#4585ff" d="M11 9h7v2h-7zM8 7h4v2H8zM5 6h3v2H5z"/>
                    <path class="stride-a" d="M7 18h3v4h2v1H7zM13 18h2v2h3v1h-5z"/>
                    <path class="stride-b" d="M7 18h2v2h3v1H7zM13 18h3v4h2v1h-5z"/>
                </svg>`;
    const nav = list.parentElement;
    const article = document.querySelector('.blog-article');
    const levels = targets.map(({link}) => Number(link.parentElement.className.match(/item--(\d)/)?.[1] || 2));
    const root = Math.min(...levels);
    const lanes = levels.map(level => Math.min(4,level-root));
    const colors = ['#3472dc','#169b98','#8661ce','#c47935','#467ba9'];
    let points = [], distances = [], position = 0, goal = 0, frame = 0, previous = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    toc.classList.add('git-outline');
    targets.forEach(({link},i) => {
        link.style.setProperty('--indent', (42+lanes[i]*12)+'px');
        link.style.setProperty('--branch',colors[lanes[i]]);
    });
    nav.append(graph, runner);

    function drawGraph() {
        if (!list.offsetHeight) return;
        const origin = nav.getBoundingClientRect();
        points = targets.map(({link},i) => {
            const rect = link.getBoundingClientRect();
            return {x:rect.left-origin.left+28+lanes[i]*12,
                y:rect.top-origin.top+nav.scrollTop+rect.height/2};
        });
        const end = points.at(-1);
        points.push({x:points[0].x,y:end.y+25});
        graph.setAttribute('height',points.at(-1).y+6);
        graph.replaceChildren();
        function shape(tag,attrs) {
            const el = document.createElementNS(graph.namespaceURI,tag);
            for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
            graph.append(el);
            return el;
        }
        const paths=[];
        points.slice(1).forEach((b,i)=>{
            const a=points[i], mid=(a.y+b.y)/2;
            const depth=Math.max(lanes[i],lanes[i+1]||0);
            const d='M'+a.x+' '+a.y+'C'+a.x+' '+mid+' '+b.x+' '+mid+' '+b.x+' '+b.y;
            for(let j=0;j<depth;j++) {
                const x=points[0].x+j*12;
                shape('path',{d:'M'+x+' '+a.y+'V'+b.y,stroke:colors[j],opacity:.32});
            }
            shape('path',{d,stroke:colors[depth],opacity:.28,'stroke-width':2});
            paths.push(shape('path',{d,stroke:colors[depth],'stroke-width':2,pathLength:1,'stroke-dasharray':'1 1'}));
        });
        const dots=points.map(({x,y},i)=>shape('circle',{cx:x,cy:y,r:i===targets.length?2.5:4,
            stroke:colors[lanes[i]||0],'stroke-width':1.7}));
        graph.paths=paths;
        graph.dots=dots;
        distances = [0];
        for (const path of paths) distances.push(distances.at(-1) + path.getTotalLength());
        cancelAnimationFrame(frame);
        frame = 0;
        position = NaN;
        update();
    }

    function moveRunner(index,positions,line,bottom) {
        if (!points.length || (!wide.matches && !sheet.open)) return;
        const start=positions[index];
        const finish=positions[index+1] ?? (article.getBoundingClientRect().bottom+scrollY);
        const done=bottom || (index===targets.length-1 && finish <= scrollY+innerHeight-54);
        const t=done?1:Math.max(0,Math.min(1,(line-start)/Math.max(1,finish-start)));
        goal = distances[index] + t * (distances[index+1] - distances[index]);
        if (!Number.isFinite(position) || reduced.matches) {
            cancelAnimationFrame(frame);
            frame = 0;
            position = goal;
            paintRunner();
        } else if (!frame && position !== goal) {
            previous = performance.now();
            frame = requestAnimationFrame(advance);
        }
    }

    // Ease distance along the SVG path so jumps never cut across a fork.
    function advance(now) {
        const dt = Math.max(0, Math.min(50, now - previous));
        previous = now;
        const delta = goal - position;
        const step = Math.min(Math.abs(delta) * (1 - Math.exp(-dt / 105)), dt * 1.2);
        position = Math.abs(delta) < .15 ? goal : position + Math.sign(delta) * step;
        paintRunner();
        frame = position === goal ? 0 : requestAnimationFrame(advance);
    }

    function paintRunner() {
        let segment = 0;
        while (segment < targets.length - 1 && distances[segment+1] <= position) segment++;
        const offset = position - distances[segment];
        const fraction = offset / (distances[segment+1] - distances[segment]);
        const {x,y} = graph.paths[segment].getPointAtLength(offset);
        runner.style.transform = 'translate(' + (x - 10) + 'px,' + (y - 10) + 'px)';
        runner.classList.toggle('walking', !reduced.matches && Math.floor(position / 5) % 2 === 1);
        graph.paths.forEach((path,i) => path.setAttribute('stroke-dashoffset', i < segment ? 0 : i === segment ? 1 - fraction : 1));
        graph.dots.forEach((dot,i) => {
            dot.setAttribute('fill', distances[i] <= position ? dot.getAttribute('stroke') : '#fff');
            dot.setAttribute('r', i === segment ? 5 : i === targets.length ? 2.5 : 3.6);
        });
        if (wide.matches && (y > nav.scrollTop + nav.clientHeight - 48 || y < nav.scrollTop + 48))
            nav.scrollTop = Math.max(0, y - nav.clientHeight * .45);
    }
    function updateFades() {
        if (!wide.matches) return;
        const depth = Math.min(36, nav.clientHeight / 5);
        const remaining = nav.scrollHeight - nav.clientHeight - nav.scrollTop;
        nav.style.setProperty('--fade-top', Math.min(depth, Math.max(0, nav.scrollTop)) + 'px');
        nav.style.setProperty('--fade-bottom', remaining <= 1 ? '0px' : Math.min(depth, remaining) + 'px');
    }
    nav.addEventListener('scroll', updateFades, { passive: true });
    const fadeObserver = new ResizeObserver(updateFades);
    fadeObserver.observe(nav);
    fadeObserver.observe(list);
    new ResizeObserver(drawGraph).observe(list);

    function syncLayout() {
        sheet.close();
        bar.hidden = wide.matches;
        if (wide.matches) marker.after(toc);
        else sheet.append(toc);
        update();
    }
    bar.onclick = () => {
        sheet.showModal();
        drawGraph();
        ensureVisible(targets[activeIndex]?.link);
    };
    sheet.querySelector('button').onclick = () => sheet.close();
    sheet.addEventListener('click', event => {
        if (event.target.closest('.blog-toc-link')) sheet.close();
        if (event.target !== sheet) return;
        const box = sheet.getBoundingClientRect();
        if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right)
            sheet.close();
    }, true);
    wide.addEventListener('change', syncLayout);

    function setActive(index) {
        if (index === activeIndex) return;
        activeIndex = index;
        bar.querySelector('span').textContent = targets[index].link.title || targets[index].link.textContent.trim();
        bar.querySelector('small').textContent = (index + 1) + ' / ' + targets.length;
        targets.forEach(function (item, i) {
            if (i === index) item.link.setAttribute('aria-current', 'location');
            else item.link.removeAttribute('aria-current');
            item.link.classList.toggle('is-active', i === index);
        });
        if (!wide.matches) ensureVisible(targets[index] && targets[index].link);
    }

    /**
     * 让高亮项在目录面板内可见。
     *
     * 这里**不能**用 link.scrollIntoView()：它会把所有可滚动祖先都滚一遍，
     * 包括 window —— 结果是每次滚动都被目录自己拽回标题位置，页面永远滚不动
     * （实测踩过）。所以只手动调整目录面板自身的 scrollTop。
     */
    function ensureVisible(link) {
        var panel = toc.querySelector('.blog-toc-nav') || toc;
        if (!link || panel.scrollHeight <= panel.clientHeight) return;
        // 用 offsetTop 累计（link 的 offsetParent 是 .blog-toc-nav 里的列表），
        // 不用 getBoundingClientRect：面板自身滚动会让 rect 基准漂移。
        var top = link.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
        var bottom = top + link.offsetHeight;
        if (top < panel.scrollTop) {
            panel.scrollTop = top;
        } else if (bottom > panel.scrollTop + panel.clientHeight) {
            panel.scrollTop = bottom - panel.clientHeight;
        }
    }

    /** 各标题距文档顶部的距离（滚动后重新测量，避免用到过期坐标） */
    function measure() {
        return targets.map(function (item) {
            var rect = item.el.getBoundingClientRect();
            return rect.top + window.scrollY;
        });
    }

    function update() {
        // 距视口顶部 120px 作为「读到这里」的判定线
        var line = window.scrollY + 120;
        var positions = measure();

        // 最后一个已越过判定线的标题即为当前章节；都还没到就用第一个
        var index = 0;
        for (var i = 0; i < positions.length; i += 1) {
            if (positions[i] <= line) index = i;
        }

        // 滚到页面底部时，末尾几个标题可能都不足以越过判定线，此时高亮最后一节
        var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        if (atBottom) index = positions.length - 1;

        setActive(index);
        moveRunner(index,positions,line,atBottom);
    }

    // 事件驱动更新，另加一个低频兜底轮询。
    //
    // 两点实测经验：
    //   1. 不要用 requestAnimationFrame 做节流 —— 一旦 rAF 不回调（标签页隐藏、
    //      无头浏览器等），「已排队」标志会永久卡住，滚动高亮就此失效。
    //   2. 不能只依赖 scroll 事件 —— 在无头浏览器里实测该事件可能完全不触发
    //      （同一份判定逻辑换成轮询则 5/5 正确）。低频轮询同时也能覆盖
    //      「整页锚点跳转」「CSS 滚动吸附」等不产生连续 scroll 事件的场景。
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.setInterval(update, 250);
    if (typeof sheet.showModal === 'function') syncLayout();
    else { bar.hidden = true; update(); }
})();
