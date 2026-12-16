(() => {
    if (location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
        if (sessionStorage.getItem('mohan.boot')) return;
        sessionStorage.setItem('mohan.boot', '1');
    } catch { return; }

    const screen = document.createElement('div');
    screen.className = 'boot-screen';
    screen.setAttribute('aria-hidden', 'true');
    const hint = document.createElement('small');
    hint.textContent = '按任意键或点击跳过';
    screen.append(hint);
    document.body.append(screen);
    const lines = [
        'MOHAN Linux  /  orbital edition  (tty1)',
        'Kernel command line: root=/dev/halo0 quiet splash',
        'Initializing virtual console',
        'Clocksource: performance.now',
        'Mapping star coordinates',
        'Setting up ocean surface buffers',
        'Registering input: pointer, wheel, touch',
        'Loading glyphs and vector paths',
        'Mounting /home/mohan',
        'Starting wave oscillator',
        'Starting ripple simulation',
        'Mounted /home/mohan/blog',
        'Loaded GitHub language map',
        'Initialized orbital archive',
        'Connected navigation controller',
        'Reached graphical target',
        'Welcome to MOHAN',
        'mohan@halo:~$ ./launch ▊'
    ];
    const events = ['keydown', 'pointerdown', 'wheel'];
    let timer, i = 0;
    function finish() {
        clearTimeout(timer);
        events.forEach(name => window.removeEventListener(name, finish));
        screen.classList.add('boot-done');
        setTimeout(() => screen.remove(), 320);
    }
    events.forEach(name => window.addEventListener(name, finish));
    const start = performance.now();
    function print() {
        const row = document.createElement('div');
        const prefix = document.createElement('span');
        if (i < 8) prefix.textContent = '[  ' + ((performance.now() - start) / 1000).toFixed(6) + '] ';
        else if (i < 16) {
            prefix.className = 'boot-ok';
            prefix.textContent = '[  OK  ] ';
        } else row.style.marginTop = '1em';
        row.append(prefix, lines[i++]);
        screen.append(row);
        screen.scrollTop = screen.scrollHeight;
        timer = i === lines.length ? setTimeout(finish, 550) : setTimeout(print, i < 16 ? 72 : 165);
    }
    print();
})();
