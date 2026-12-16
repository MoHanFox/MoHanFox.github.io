/**
 * resume.js — 简历树渲染（第 3 屏）
 *
 * 数据来源：assets/data/resume.json（可用 JSON 自由定制，支持任意层级子级）
 * 渲染约定：
 *   - 主干在板块左端，由 .resume-tree::before 画出；
 *   - 子级用嵌套 <ul class="resume-children">，相对父级缩进并带分支线；
 *   - 节点圆点 .resume-dot 绝对定位到主干/分支线上。
 * 容错：数据下载失败时只在该区块显示提示，不影响页面其它部分。
 */
(function () {
    'use strict';

    var DATA_URL = 'assets/data/resume.json';

    var tree = document.querySelector('[data-resume-tree]');
    var profileBox = document.querySelector('[data-resume-profile]');
    var statusEl = document.querySelector('[data-resume-status]');
    var jump = document.querySelector('.resume-jump');

    /** 设置区块状态文案；kind 为 'error' 时高亮样式 */
    function setStatus(message, kind) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.classList.toggle('resume-status--error', kind === 'error');
    }

    function createEl(tag, className, text) {
        var el = document.createElement(tag);
        if (className) el.className = className;
        if (typeof text === 'string' && text) el.textContent = text;
        return el;
    }

    /** 渲染树节点（递归） */
    function renderNode(item) {
        if (!item || typeof item !== 'object') return null;

        var li = createEl('li', 'resume-node');
        var row = createEl('div', 'resume-item');

        row.appendChild(createEl('span', 'resume-dot'));

        var head = createEl('div', 'resume-item-head');
        var title = item.title || item.name || '';
        if (title) head.appendChild(createEl('h3', 'resume-item-title', String(title)));
        if (item.time) head.appendChild(createEl('span', 'resume-item-time', String(item.time)));

        if (head.childNodes.length) row.appendChild(head);

        if (item.desc) {
            var desc = createEl('p', 'resume-item-desc', String(item.desc));
            // 允许数据里用 \n 表示换行
            desc.style.whiteSpace = 'pre-line';
            row.appendChild(desc);
        }

        var tags = Array.isArray(item.tags) ? item.tags : [];
        if (tags.length) {
            var tagBox = createEl('div', 'resume-tags');
            tags.forEach(function (tag) {
                if (tag === null || tag === undefined || tag === '') return;
                tagBox.appendChild(createEl('span', 'resume-tag', String(tag)));
            });
            if (tagBox.childNodes.length) row.appendChild(tagBox);
        }

        li.appendChild(row);

        var children = Array.isArray(item.children) ? item.children : [];
        if (children.length) {
            var sub = createEl('ul', 'resume-list resume-children');
            children.forEach(function (child) {
                var childNode = renderNode(child);
                if (childNode) sub.appendChild(childNode);
            });
            if (sub.childNodes.length) li.appendChild(sub);
        }

        return li;
    }

    /** 渲染概览卡 */
    function renderProfile(profile) {
        if (!profileBox || !profile || typeof profile !== 'object') return;
        profileBox.textContent = '';

        var left = createEl('div', 'resume-profile-main');
        const badge = createEl('div', 'profile-badge', 'PLAYER  /  PROFILE');
        const emblem = createEl('img');
        emblem.src = 'assets/img/halo.svg';
        emblem.alt = '';
        badge.prepend(emblem);
        left.appendChild(badge);
        if (profile.name) left.appendChild(createEl('h3', 'resume-profile-name', String(profile.name)));
        if (profile.title) {
            const [bio, qq] = String(profile.title).split(/,\s*(?=QQ:)/);
            left.appendChild(createEl('p', 'resume-profile-title', bio));
            if (qq) left.appendChild(createEl('span', 'profile-contact', qq));
        }
        if (left.childNodes.length) profileBox.appendChild(left);

        var links = Array.isArray(profile.links) ? profile.links : [];
        var linkBox = createEl('div', 'resume-profile-links');
        links.forEach(function (link) {
            if (!link || !link.label || !link.url) return;
            var a = createEl('a', 'resume-profile-link', String(link.label));
            a.href = String(link.url);
            if (/^https?:/i.test(a.href)) {
                a.target = '_blank';
                a.rel = 'noopener';
            }
            linkBox.appendChild(a);
        });
        if (linkBox.childNodes.length) profileBox.appendChild(linkBox);

        // 数据里没有概览内容时，不要留一个空壳卡片
        if (!profileBox.childNodes.length) profileBox.remove();
    }

    function render(data) {
        if (!tree) return;
        if (!data || !Array.isArray(data.timeline)) {
            throw new Error('简历数据缺少 timeline 数组');
        }

        renderProfile(data.profile);

        var list = createEl('ul', 'resume-list');
        var count = 0;

        data.timeline.forEach(function (section) {
            var node = renderNode(section);
            if (!node) return;
            list.appendChild(node);
            count += 1;
        });

        if (!count) throw new Error('简历数据 timeline 为空');

        tree.textContent = '';
        tree.appendChild(list);
        initRun(list);

        // 「跳至最下」交给 CSS 平滑滚动即可；这里只兜底保证锚点存在
        if (jump && !jump.getAttribute('href')) {
            jump.setAttribute('href', '#bottom');
        }
    }

    function initRun(list) {
        const track = createEl('div', 'run-track');
        track.setAttribute('aria-hidden', 'true');
        track.innerHTML = `
            <div class="run-fill"></div>
            <div class="run-player">
                <svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges">
                    <path d="M1 9h2v3h3v2h3v-2h2v-2h2V3h2V1h7v2h2v5h-6v1h4v1h-5v2h3v3h-1v-1h-3v3h-2v2H7v-2H5v-1H3v-2H1Z"/>
                    <path fill="white" d="M16 3h2v2h-2z"/>
                    <path fill="#4585ff" d="M11 9h7v2h-7zM8 7h4v2H8zM5 6h3v2H5z"/>
                    <path class="stride-a" d="M7 18h3v4h2v1H7zM13 18h2v2h3v1h-5z"/>
                    <path class="stride-b" d="M7 18h2v2h3v1H7zM13 18h3v4h2v1h-5z"/>
                </svg>
            </div>
            <div class="run-end"></div>`;
        tree.classList.add('run-ready');
        tree.prepend(track);
        const player = track.querySelector('.run-player');
        const fill = track.querySelector('.run-fill');
        const sections = Array.from(list.children);
        const obstacles = sections.slice(1).map(() => {
            const cactus = createEl('i', 'run-cactus');
            track.append(cactus);
            return cactus;
        });
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        const coins = Array.from(list.querySelectorAll('.resume-children .resume-dot'));
        let coinY = [], stops = [], height, size, frame;
        function layout() {
            const origin = track.getBoundingClientRect().top;
            size = player.offsetWidth;
            height = track.offsetHeight - 28;
            coinY = coins.map(coin => {
                const rect = coin.getBoundingClientRect();
                return rect.top - origin + rect.height / 2;
            });
            stops = sections.map(node => node.getBoundingClientRect().top - origin + 24);
            obstacles.forEach((el,i) => el.style.top = stops[i+1] + 'px');
            update();
        }
        function update() {
            frame = 0;
            const top = track.getBoundingClientRect().top;
            const y = Math.min(height - size, Math.max(0, innerHeight * .42 - top - size/2));
            const center = y + size/2;
            let lift = 0;
            for (const stop of stops.slice(1)) {
                const distance = (center - stop) / (size * 1.65);
                lift = Math.max(lift, 1 - distance * distance);
            }
            player.style.transform = 'translate(' + (reduced.matches ? 0 : lift * size * .82) + 'px,' + y + 'px)';
            player.classList.toggle('step', !reduced.matches && Math.floor(y/13) % 2 === 1);
            fill.style.transform = 'scaleY(' + (y >= height-size ? 1 : center/height) + ')';
            const active = Math.max(0, stops.filter(stop => stop <= center).length - 1);
            sections.forEach((el,i) => {
                el.classList.toggle('run-active', i === active);
                el.classList.toggle('run-passed', i < active);
            });
            coins.forEach((coin,i) => {
                coin.classList.toggle('collected', center >= coinY[i] || y >= height - size);
            });
        }
        function schedule() {
            if (!frame) frame = requestAnimationFrame(update);
        }
        new ResizeObserver(layout).observe(tree);
        window.addEventListener('scroll', schedule, { passive:true });
        window.addEventListener('resize', schedule);
        reduced.addEventListener('change', schedule);
        layout();
    }

    function init() {
        // 页面上没有简历区块时静默退出（便于本脚本被其它页面复用）
        if (!tree) return;

        if (location.protocol === 'file:' && document.getElementById('profile-data')) {
            render(JSON.parse(document.getElementById('profile-data').textContent));
            return;
        }
        if (typeof fetch !== 'function') {
            setStatus('当前浏览器不支持自动载入简历数据，请升级浏览器后重试。', 'error');
            return;
        }

        fetch(DATA_URL, { cache: 'no-cache' })
            .then(function (response) {
                if (!response.ok) {
                    throw new Error('HTTP ' + response.status);
                }
                return response.json();
            })
            .then(function (data) {
                render(data);
            })
            .catch(function (error) {
                // 只降级这一个区块：正文仍可阅读，页脚与其它区块不受影响
                setStatus('简历数据载入失败（' + (error && error.message ? error.message : '未知错误') +
                    '）。请确认 ' + DATA_URL + ' 存在且为合法 JSON。', 'error');
            });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
