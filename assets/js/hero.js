(function () {
    'use strict';

    function initScrollReveal() {
        var nodes = document.querySelectorAll('[data-animate]');
        if (!nodes.length) return;

        // 不支持 IntersectionObserver 时保持默认可见，直接不做动画
        if (!('IntersectionObserver' in window)) return;

        document.documentElement.classList.add('js-reveal');

        var lastY = window.scrollY;

        var observer = new IntersectionObserver(function (entries) {
            var goingDown = window.scrollY >= lastY;
            lastY = window.scrollY;

            entries.forEach(function (entry) {
                var target = entry.target;

                if (entry.isIntersecting) {
                    target.classList.add('is-visible');
                    return;
                }

                // 视口之外：位于视口上方说明是「往下滑时从顶部离开」→ 保留状态；
                // 位于下方说明是「往上滑时从底部离开」→ 淡出。
                var rect = entry.boundingClientRect;
                var above = rect.bottom <= 0;

                if (above) {
                    target.classList.add('is-visible');
                } else if (!goingDown) {
                    target.classList.remove('is-visible');
                }
            });
        }, {
            // 阈值取 0，配一点内缩：区块基本离开视口才处理，避免边缘反复抖动
            threshold: 0,
            rootMargin: '-6% 0px -6% 0px'
        });

        Array.prototype.forEach.call(nodes, function (node) {
            observer.observe(node);
        });

        // 兜底：4 秒后把「当前在视口内」的补上显示，避免任何情况下内容被“藏住”
        window.setTimeout(function () {
            Array.prototype.forEach.call(nodes, function (node) {
                var rect = node.getBoundingClientRect();
                var inView = rect.bottom > 0 && rect.top < window.innerHeight;
                if (inView) node.classList.add('is-visible');
            });
        }, 4000);
    }

    /* ---------------- 启动 ---------------- */

    function init() {

        initScrollReveal();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
