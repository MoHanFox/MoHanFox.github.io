(() => {
    const dialog = document.querySelector('.image-preview');
    if (!dialog?.showModal) return;

    const view = dialog.querySelector('.image-preview-view');
    const preview = view.querySelector('img');
    const size = dialog.querySelector('[data-size]');

    function setOriginal(original) {
        view.classList.toggle('is-original', original);
        size.textContent = original ? '适应窗口' : '原始尺寸';
        view.scrollTo(0, 0);
    }

    function open(image) {
        if (dialog.open || !image.naturalWidth) return;
        preview.src = image.currentSrc || image.src;
        preview.alt = image.alt;
        dialog.showModal();
        setOriginal(false);
    }

    // 保留链接图片的原有跳转行为。
    document.querySelectorAll('.blog-article img:not(a img)').forEach(image => {
        image.title ||= '双击查看大图';
        image.tabIndex = 0;
        image.setAttribute('aria-haspopup', 'dialog');
        image.addEventListener('dblclick', () => open(image));
        image.addEventListener('keydown', event => {
            if (event.key === 'Enter') open(image);
        });

        let lastTap;
        image.addEventListener('pointerup', event => {
            if (event.pointerType !== 'touch' || !event.isPrimary) return;
            if (lastTap && event.timeStamp - lastTap.timeStamp < 350 &&
                Math.hypot(event.clientX - lastTap.clientX, event.clientY - lastTap.clientY) < 28) {
                lastTap = null;
                open(image);
            } else {
                lastTap = event;
            }
        });
    });

    size.onclick = preview.ondblclick = () => setOriginal(!view.classList.contains('is-original'));
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
        if (event.target === view || event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => preview.removeAttribute('src'));
})();
