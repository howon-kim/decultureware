#!/usr/bin/env python3
"""Build public files only for Cloudflare Pages (Python standard library only)."""
import json
import shutil
import subprocess
import sys

from site_common import PUBLIC_DIR, ROOT, load_apps

OUTPUT = ROOT / 'dist'
PUBLIC_FILES = ('index.html', '404.html', 'favicon.ico', 'apple-touch-icon.png', 'theme.css', 'theme.js', 'showroom.css', 'showroom.js',
                'home.css', 'home.js', 'glass.js', 'subpage.css', '_headers', '_redirects',
                'assets/fonts/DCW-Suite-v1.woff2', 'assets/fonts/SUITE-LICENSE.txt')
PUBLIC_EXTENSIONS = {'.html', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.webp', '.avif',
                     '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf'}


def validate_habitplate_courses():
    courses_root = PUBLIC_DIR / 'habitplate' / 'courses'
    if not courses_root.exists():
        return
    for version_dir in sorted(p for p in courses_root.iterdir() if p.is_dir()):
        catalog_path = version_dir / 'Catalog.json'
        if not catalog_path.is_file():
            raise RuntimeError(f'Missing Catalog.json in {version_dir.relative_to(PUBLIC_DIR)}')
        catalog = json.loads(catalog_path.read_text(encoding='utf-8'))
        entries = catalog.get('diet_course_catalog_extension')
        if not isinstance(entries, list):
            raise RuntimeError(f'Invalid Catalog.json: diet_course_catalog_extension must be a list ({catalog_path})')
        seen = set()
        for entry in entries:
            if not isinstance(entry, dict):
                raise RuntimeError(f'Invalid catalog entry in {catalog_path}')
            course_id = entry.get('course_id')
            name = entry.get('name')
            objective = entry.get('primary_objective')
            if not all(isinstance(v, str) and v.strip() for v in (course_id, name, objective)):
                raise RuntimeError(f'Invalid catalog entry fields in {catalog_path}: {entry}')
            if course_id in seen:
                raise RuntimeError(f'Duplicate course_id {course_id!r} in {catalog_path}')
            seen.add(course_id)
        for plan_path in sorted(version_dir.glob('*.json')):
            if plan_path.name == 'Catalog.json':
                continue
            plan = json.loads(plan_path.read_text(encoding='utf-8'))
            metadata = plan.get('metadata')
            phases = plan.get('phase_definitions')
            if (not isinstance(metadata, dict)
                    or not isinstance(metadata.get('title'), str)
                    or not isinstance(metadata.get('total_days'), int)
                    or not isinstance(phases, list)
                    or not phases):
                raise RuntimeError(f'Invalid course plan JSON: {plan_path.relative_to(PUBLIC_DIR)}')


def build():
    subprocess.run([sys.executable, str(ROOT / 'scripts/build-showroom.py')], check=True)
    validate_habitplate_courses()
    if OUTPUT.is_symlink():
        raise RuntimeError('dist must not be a symbolic link')
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir()
    for name in PUBLIC_FILES:
        (OUTPUT / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(PUBLIC_DIR / name, OUTPUT / name)
    # Chak is not in the app catalog yet, but its privacy policy must be public for App Store review.
    for directory in ['apps', 'ko', 'ja', 'chak', *(app['slug'] for app in load_apps())]:
        for source in (PUBLIC_DIR / directory).rglob('*'):
            relative = source.relative_to(PUBLIC_DIR)
            if (not source.is_file() or source.is_symlink()
                    or source.suffix.lower() not in PUBLIC_EXTENSIONS
                    or any(part.startswith('.') for part in relative.parts)):
                continue
            if source.stat().st_size > 25 * 1024 * 1024:
                raise RuntimeError(f'Cloudflare file size limit exceeded: {relative}')
            target = OUTPUT / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
    files = [path for path in OUTPUT.rglob('*') if path.is_file()]
    if len(files) > 20_000:
        raise RuntimeError('Cloudflare file count limit exceeded')
    print(f'Built {len(files)} public files in dist; PHP, configuration and development files excluded.')


if __name__ == '__main__':
    build()
