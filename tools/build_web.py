"""Create the deployable browser ZIP without shipping authoring files or duplicate PNGs."""
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
ART_HEADER = 'window.IRON_ART_META='


def encode(base, formats, dest, encoder):
    relative = Path(base).with_suffix('.webp')
    target = dest / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    if 'webp' in formats:
        shutil.copy2(ROOT / relative, target)
    else:
        source = ROOT / Path(base).with_suffix('.png')
        quality = '93' if source.parent.name in {'units', 'portraits', 'icons', 'field'} else '85'
        subprocess.run([encoder, '-quiet', '-q', quality, '-alpha_q', '100',
                        '-sharp_yuv', '-mt', str(source), '-o', str(target)], check=True)
    return base, ['webp']


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path, help='Output ZIP path')
    parser.add_argument('--choreo-lab', action='store_true', help='Include the interactive effects lab in a review build.')
    args = parser.parse_args()
    if args.zip.exists():
        parser.error(f'{args.zip} already exists. Choose a new output path.')
    encoder = shutil.which('cwebp')
    if not encoder:
        parser.error('Install the WebP command-line tools so cwebp is on PATH.')
    metadata = json.loads((ROOT / 'assets/art-metadata.js').read_text()
                          .strip().removeprefix(ART_HEADER).rstrip(';'))
    with TemporaryDirectory(prefix='iron-release-') as work:
        dest = Path(work) / 'web'
        dest.mkdir()
        for name in ('index.html', 'favicon.ico'):
            shutil.copy2(ROOT / name, dest / name)
        for name in ('css', 'js', 'vendor/three', 'assets/music'):
            shutil.copytree(ROOT / name, dest / name)
        if args.choreo_lab:
            (dest / 'tools').mkdir()
            for name in ('vfx-lab.html', 'vfx-lab.css', 'vfx-lab.js'):
                shutil.copy2(ROOT / 'tools' / name, dest / 'tools' / name)
        with ThreadPoolExecutor(max_workers=5) as pool:
            bases, formats = zip(*metadata['images'].items())
            metadata['images'] = dict(pool.map(
                lambda job: encode(*job, dest, encoder), zip(bases, formats)))
        (dest / 'assets/art-metadata.js').write_text(
            ART_HEADER + json.dumps(metadata, separators=(',', ':')) + ';\n')
        html = (dest / 'index.html').read_text()
        for script in re.findall(r'data-game-src="([^"]+)"', html):
            if not (dest / script).is_file():
                raise FileNotFoundError(script)
        (dest / 'PLAY.txt').write_text(
            'Iron Requiem · The Unbroken Chorus\n\n'
            'Extract the ZIP into the root of a static website and serve index.html over HTTPS.\n'
            'For a local preview, run python3 -m http.server 8000 in the extracted folder\n'
            'and open http://localhost:8000 in a desktop or mobile browser.\n'
            'Use System to export saves before moving to a different domain or browser.\n\n'
            'Third-party notice: vendor/three/LICENSE\n'
            + ('Open tools/vfx-lab.html on the same server to compare bloom and Canvas effects.\n'
               if args.choreo_lab else ''), encoding='utf-8')
        args.zip.parent.mkdir(parents=True, exist_ok=True)
        staging = Path(work) / 'release.zip'
        with ZipFile(staging, 'w') as archive:
            for file in sorted(dest.rglob('*')):
                if file.is_file():
                    archive.write(file, file.relative_to(dest),
                                  ZIP_STORED if file.suffix == '.webp' else ZIP_DEFLATED)
        with ZipFile(staging) as archive:
            bad = archive.testzip()
            if bad:
                raise ValueError(f'Invalid ZIP entry: {bad}')
        shutil.move(staging, args.zip)
    print(f'{args.zip} · {args.zip.stat().st_size / 1e6:.1f} MB · {len(metadata["images"])} WebP files')


if __name__ == '__main__':
    main()
