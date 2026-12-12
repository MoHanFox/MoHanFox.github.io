/**
 * mermaid.js — 把文章里的 ```mermaid 围栏画成图
 *
 * 分工：
 *   - 构建时（scripts/markdown.mjs 的 renderMermaidBlock）只产出「源码 + 空画布」，
 *     不跑 mermaid，构建机不需要 Chromium，也不会把 6MB 的运行库塞进每篇文章；
 *   - 浏览器里由本脚本读源码、调用 mermaid 渲染成内联 SVG。
 *
 * 三个刻意的行为：
 *   1. **懒加载**：mermaid.min.js 体积不小（约 5.7MB，未压缩），所以只在图块
 *      快要进入视口时（rootMargin 300px）才开始下载并渲染，读长文时第一屏不会被它拖慢。
 *   2. **源码兜底**：源码始终留在 DOM 里。脚本没跑、运行库加载失败、语法写错时，
 *      访客看到的是能读的源码，而不是一块空白或半截报错图。
 *   3. **串行渲染**：mermaid.render 内部有共享状态，并发调用会互相污染临时容器，
 *      这里用一条 promise 队列逐个画。
 *
 * 渲染库位置由 <script src> 反推（assets/js/mermaid.js -> assets/vendor/mermaid/mermaid.min.js），
 * 也可以用 <script data-mermaid-src="…"> 显式指定。
 */
(function () {
    'use strict';

    var figures = Array.prototype.slice.call(document.querySelectorAll('[data-mermaid]'));
    if (!figures.length) return;

    /* ------------------------------------------------------------------ */
    /* 1. 运行库：位置 + 懒加载 + 一次性配置                                */
    /* ------------------------------------------------------------------ */

    var current = document.currentScript;
    var vendorSrc = (current && current.getAttribute('data-mermaid-src')) || deriveVendorSrc(current);

    /** 由本脚本自身的 URL 推导 vendor 路径；拿不到 src 时用相对文章页（/pages/blog/）的默认值 */
    function deriveVendorSrc(script) {
        if (!script || !script.src) return '../../assets/vendor/mermaid/mermaid.min.js';
        // script.src 是绝对 URL：…/assets/js/mermaid.js -> …/assets/js/ + ../vendor/mermaid/…
        return script.src.replace(/[^/]*$/, '') + '../vendor/mermaid/mermaid.min.js';
    }

    /**
     * mermaid 初始化选项。
     *
     * 配色对齐站点令牌（assets/css/base.css）：主色 #2d6bef、正文墨色 #1a1a2e、
     * 边框 #e2e8f0。用 base 主题 + themeVariables，而不是 default/dark，
     * 是为了让图里的节点与代码块、引用块看起来是同一套设计。
     *
     * securityLevel 保持 strict：图源码来自 Issue 正文，属于不可信输入，
     * strict 会经 DOMPurify 清洗 label 里的 HTML，`<b>`、`<br/>` 这类排版标签仍然有效。
     */
    var MERMAID_CONFIG = {
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        fontFamily: "'oppoSansRegular', 'oppoSansMedium', -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif",
        themeVariables: {
            primaryColor: '#ebf4ff',
            primaryTextColor: '#1a1a2e',
            primaryBorderColor: '#2d6bef',
            secondaryColor: '#e6e9f2',
            tertiaryColor: '#ffffff',
            lineColor: '#6b7280',
            textColor: '#1a1a2e',
            clusterBkg: '#f7f9fc',
            clusterBorder: '#c7d2e5',
            edgeLabelBackground: '#ffffff',
            fontSize: '14px'
        },
        flowchart: {
            // 注意：mermaid 12 起 flowchart 的 label **一律**走 foreignObject（HTML）渲染，
            // `flowchart.htmlLabels: false` 已经不再生效（实测仍是 foreignObject）。
            // 所以 label 里能写 `<br/>`、`<b>`，而安全性靠下面 securityLevel: 'strict'
            // 的净化兜底 —— 实测 `<img src=x onerror=alert(1)>` 渲染后 onerror 被剥掉、
            // 只剩一个 img 标签（会显示成破图标，但不会执行任何脚本）。
            curve: 'basis',
            nodeSpacing: 40,
            rankSpacing: 48,
            padding: 12,
            useMaxWidth: true
        },
        // 单篇博客里的图不会大到这个量级；设上限是为了防止异常输入把浏览器拖死
        maxTextSize: 60000,
        maxEdges: 800
    };

    var libraryPromise = null;
    var configured = false;
    var loadAttempts = 0;

    function loadLibrary() {
        if (window.mermaid) return Promise.resolve(window.mermaid);
        if (libraryPromise) return libraryPromise;
        // 文件真加载不上时（部署漏了 vendor 目录、离线缓存坏了），别让每个图块
        // 各插一个 <script> 去重试：给两次机会然后放弃，剩下的图块直接走源码。
        if (loadAttempts >= 2) return Promise.reject(new Error('mermaid 运行库多次加载失败，不再重试'));
        loadAttempts += 1;

        libraryPromise = new Promise(function (resolve, reject) {
            var script = document.createElement('script');
            script.src = vendorSrc;
            script.async = true;
            script.onload = function () {
                if (!window.mermaid) {
                    reject(new Error('mermaid.min.js 已加载，但没有挂载 window.mermaid'));
                    return;
                }
                resolve(window.mermaid);
            };
            script.onerror = function () {
                reject(new Error('无法加载 ' + vendorSrc));
            };
            document.head.appendChild(script);
        }).then(function (mermaid) {
            if (!configured) {
                mermaid.initialize(MERMAID_CONFIG);
                configured = true;
            }
            return mermaid;
        });

        // 失败后清空缓存，让后面的图块还能再试一次（网络恢复了就正常了）
        libraryPromise.catch(function () {
            libraryPromise = null;
        });

        return libraryPromise;
    }

    /* ------------------------------------------------------------------ */
    /* 2. 单个图块：渲染 / 失败兜底 / 源码开关                              */
    /* ------------------------------------------------------------------ */

    var seq = 0;

    /** 「查看源码」按钮：只在脚本接管之后才解除 hidden，避免出现点了没反应的死按钮 */
    function enableToggle(figure) {
        var button = figure.querySelector('[data-mermaid-toggle]');
        if (!button || button.getAttribute('data-bound') === '1') return;
        button.setAttribute('data-bound', '1');
        button.hidden = false;
        button.addEventListener('click', function () {
            var shown = figure.getAttribute('data-source') === 'shown';
            figure.setAttribute('data-source', shown ? 'hidden' : 'shown');
            button.textContent = shown ? '查看源码' : '收起源码';
            button.setAttribute('aria-expanded', shown ? 'false' : 'true');
        });
    }

    /** 失败兜底：把源码亮出来，并在上方给一行人话提示 */
    function markFailed(figure, error) {
        figure.setAttribute('data-state', 'error');

        var canvas = figure.querySelector('[data-mermaid-canvas]');
        if (canvas && !canvas.querySelector('.mermaid-figure__error')) {
            var note = document.createElement('p');
            note.className = 'mermaid-figure__error';
            note.textContent = 'Mermaid 图渲染失败，已显示源码。';
            if (error && error.message) note.title = String(error.message);
            canvas.insertBefore(note, canvas.firstChild);
        }

        // 按钮仍然有用：源码就在下面，可以折叠起来
        enableToggle(figure);
    }

    function renderFigure(figure, mermaid) {
        if (figure.getAttribute('data-state')) return Promise.resolve();

        var canvas = figure.querySelector('[data-mermaid-canvas]');
        var codeEl = figure.querySelector('[data-mermaid-source] code');
        var source = codeEl && typeof codeEl.textContent === 'string' ? codeEl.textContent : '';

        if (!canvas || !source.trim()) {
            figure.setAttribute('data-state', 'empty');
            return Promise.resolve();
        }

        // id 既要 CSS 安全，也要能反推 mermaid 失败时可能留下的临时容器
        var id = 'mermaid-fig-' + (seq += 1);

        return mermaid.render(id, source).then(function (result) {
            if (!result || typeof result.svg !== 'string' || !result.svg.trim()) {
                throw new Error('mermaid 返回了空 SVG');
            }

            var holder = document.createElement('div');
            holder.className = 'mermaid-figure__svg';
            // result.svg 由 mermaid 生成，securityLevel: 'strict' 下 label 已经过 DOMPurify
            holder.innerHTML = result.svg;

            canvas.insertBefore(holder, canvas.firstChild);
            if (result && typeof result.bindFunctions === 'function') result.bindFunctions(holder);

            figure.setAttribute('data-state', 'ready');
            enableToggle(figure);
        }).catch(function (error) {
            // mermaid 渲染失败时会在 body 里留下 id 为 d<id> / <id> 的临时节点
            ['d' + id, id].forEach(function (tempId) {
                var leaked = document.getElementById(tempId);
                if (leaked && !canvas.contains(leaked)) leaked.remove();
            });
            if (window.console && typeof window.console.warn === 'function') {
                window.console.warn('[mermaid] 渲染失败:', error);
            }
            markFailed(figure, error);
        });
    }

    /* ------------------------------------------------------------------ */
    /* 3. 调度：进入视口才动手，且一次只画一个                               */
    /* ------------------------------------------------------------------ */

    var queue = Promise.resolve();

    function enqueue(figure) {
        if (figure.getAttribute('data-queued') === '1') return;
        figure.setAttribute('data-queued', '1');

        queue = queue.then(function () {
            return loadLibrary()
                .then(function (mermaid) {
                    return renderFigure(figure, mermaid);
                })
                .catch(function (error) {
                    if (window.console && typeof window.console.warn === 'function') {
                        window.console.warn('[mermaid] 初始化失败:', error);
                    }
                    // 运行库没到位：源码本来就在页面上，不需要额外打补丁
                });
        });
    }

    if (typeof window.IntersectionObserver !== 'function') {
        figures.forEach(enqueue);
        return;
    }

    var observer = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            enqueue(entry.target);
        });
    }, { rootMargin: '300px 0px', threshold: 0 });

    figures.forEach(function (figure) {
        observer.observe(figure);
    });
})();
