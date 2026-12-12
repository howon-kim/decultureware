(() => {
    'use strict';
    const root = document.documentElement;
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    let button;

    function apply(dark) {
        root.dataset.theme = dark ? 'dark' : 'light';
        for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
            meta.content = dark ? '#111111' : '#ffffff';
        }
        if (button) button.setAttribute('aria-pressed', String(dark));
    }

    // The visitor's own choice wins and lasts across pages and visits; until then, follow the device.
    function saved() {
        try { return localStorage.getItem('theme'); } catch { return null; }
    }

    function restore() {
        const choice = saved();
        apply(choice ? choice === 'dark' : system.matches);
    }

    function toggle() {
        const dark = root.dataset.theme !== 'dark';
        try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* storage is blocked: this page only */ }
        apply(dark);
    }

    restore();
    system.addEventListener('change', restore);
    // Pages restored by the back button, and other open tabs, pick up the latest choice.
    window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
    window.addEventListener('storage', event => { if (event.key === 'theme' || event.key === null) restore(); });

    document.addEventListener('DOMContentLoaded', () => {
        const header = document.querySelector('.header');
        if (!header) return;
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-toggle';
        const labels = {en: 'Dark mode', ko: '다크 모드', ja: 'ダークモード'};
        button.setAttribute('aria-label', labels[root.lang] || labels.en);
        button.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
        button.addEventListener('click', toggle);
        (header.querySelector('nav') || header).append(button);
    }, {once: true});
})();
