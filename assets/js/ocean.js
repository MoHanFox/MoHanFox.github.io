(() => {
    const canvas = document.querySelector('.hero-ocean');
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const hero = canvas.closest('.hero');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let width, height, gap, radius, frame, last = 0, visible = false;
    let waves = [], hold = null;
    const seconds = () => performance.now() / 1000;

    function resize() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        const scale = Math.min(devicePixelRatio, 2);
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        gap = Math.max(10, Math.sqrt(width * height / 14500));
        radius = Math.min(190, Math.max(94, width * .15));
        draw(performance.now());
    }

    function draw(now) {
        const t = now / 1000;
        waves = waves.filter(w => t - w.start < 3);
        let lift = 0;
        if (hold) {
            lift = 1 - Math.exp(-6 * Math.max(0, t - hold.start));
            if (hold.end) {
                lift *= Math.exp(-7 * (t - hold.end));
                if (lift < .005) hold = null;
            }
        }
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#397ce5';
        // Project successive rows with wider spacing in the foreground.
        for (let y = -60; y < height + 180;) {
            const depth = Math.max(0, y / height);
            const step = gap * (.72 + depth * .82);
            for (let x = width / 2 % step - step; x < width + step; x += step) {
                const phase = x / 90 + y / 52 - t * 1.24;
                let z = .48 * Math.sin(phase + .75 * Math.sin(y / 76 + t * .5))
                    + .32 * Math.cos(x / 155 - y / 73 + t)
                    + .16 * Math.sin(x / 46 + y / 35 - t * 1.6);
                for (const w of waves) {
                    const age = t - w.start;
                    const d = Math.sqrt((x - w.x) ** 2 + (y - w.y) ** 2) - age * 310;
                    if (Math.abs(d) < 160) z += (1 - age / 3) * Math.cos(d / 20) * Math.exp(-d * d / 5700);
                }
                const pull = hold ? lift * Math.exp(-((x - hold.x) ** 2 + (y - hold.y) ** 2) / (radius * radius)) : 0;
                const light = Math.max(.08, Math.min(1, .48 + .43 * z + pull * .8));
                ctx.globalAlpha = light * Math.min(1, .42 + depth);
                ctx.beginPath();
                ctx.arc(x + (hold ? (hold.x - x) * pull * .33 : 0),
                    y - z * (12 + 22 * depth) - pull * radius * .63,
                    (.65 + light * 1.18) * (.7 + depth * .76), 0, 2 * Math.PI);
                ctx.fill();
            }
            y += step * .81;
        }
    }

    function animate(now) {
        if (now - last >= 30) {
            draw(now);
            last = now;
        }
        frame = requestAnimationFrame(animate);
    }

    function sync() {
        cancelAnimationFrame(frame);
        hold = null;
        waves = [];
        if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(animate);
        else if (motion.matches) draw(performance.now());
    }

    function move(event) {
        if (hold?.id !== event.pointerId) return;
        const rect = canvas.getBoundingClientRect();
        hold.x = event.clientX - rect.left;
        hold.y = event.clientY - rect.top;
    }

    hero.addEventListener('pointerdown', event => {
        if (motion.matches || !event.isPrimary || event.button !== 0 || event.target.closest('a')) return;
        hero.setPointerCapture(event.pointerId);
        hold = { id: event.pointerId, start: seconds() };
        move(event);
    });
    hero.addEventListener('pointermove', move);
    hero.addEventListener('lostpointercapture', event => {
        if (hold?.id !== event.pointerId) return;
        hold.id = null;
        hold.end = seconds();
        if (waves.length >= 16) waves.shift();
        waves.push({ x: hold.x, y: hold.y, start: hold.end });
    });
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
    }).observe(canvas);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
})();
