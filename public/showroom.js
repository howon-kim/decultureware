'use strict';
(() => {
    // Arrows move one screenshot at a time, and go away when there is nothing more that way.
    for (const strip of document.querySelectorAll('.strip')) {
        const row = strip.querySelector('.screenshots'), [back, on] = strip.querySelectorAll('.arrow');
        const update = () => {
            back.disabled = row.scrollLeft < 2;
            on.disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 2;
        };
        for (const arrow of [back, on]) arrow.addEventListener('click', () => {
            const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
            row.scrollBy({left: Number(arrow.dataset.step) * (row.firstElementChild.offsetWidth + gap),
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
        });
        row.addEventListener('scroll', update, {passive: true});
        new ResizeObserver(update).observe(row);
        update();
    }

    // The viewer pages through the opening screenshots and the rest of that device's gallery.
    const dialog = document.querySelector('.lightbox');
    if (!dialog) return;
    let images = [], current = 0, opener;
    const image = dialog.querySelector('img');
    const show = () => {
        image.src = images[current].src;
        image.alt = images[current].alt;
        dialog.querySelector('.image-count').textContent = `${current + 1} / ${images.length}`;
    };
    const next = direction => { current = (current + direction + images.length) % images.length; show(); };
    document.querySelectorAll('.screenshot').forEach(button => button.addEventListener('click', () => {
        opener = button;
        const {gallery, lead} = button.parentElement.dataset, device = gallery || lead;
        images = [...document.querySelectorAll(`[data-lead="${device}"] img, [data-gallery="${device}"] img`)];
        current = images.indexOf(button.querySelector('img'));
        dialog.querySelectorAll('.previous, .next').forEach(arrow => { arrow.hidden = images.length < 2; });
        show(); dialog.showModal(); document.body.style.overflow = 'hidden';
    }));
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.querySelector('.previous').addEventListener('click', () => next(-1));
    dialog.querySelector('.next').addEventListener('click', () => next(1));
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); next(event.key === 'ArrowLeft' ? -1 : 1); }
    });
    dialog.addEventListener('close', () => { document.body.style.overflow = ''; opener?.focus(); });
})();
