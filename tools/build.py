import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
FOLDERS = ('_locales', 'icons', 'privacy', 'src')
GECKO = {
    'id': 'subcontext@subcontext.extension',
    'strict_min_version': '140.0',
    'data_collection_permissions': {'required': ['websiteContent', 'authenticationInfo']},
}


def package_files():
    for folder in FOLDERS:
        for path in sorted((ROOT / folder).rglob('*')):
            if path.is_file():
                yield path, path.relative_to(ROOT).as_posix()


def firefox_manifest(manifest):
    result = json.loads(json.dumps(manifest))
    result.pop('minimum_chrome_version', None)
    worker = result['background']['service_worker']
    imports = re.findall(r"'/(src/[^']+\.js)'", (ROOT / worker).read_text(encoding='utf-8'))
    result['background'] = {'scripts': [*imports, worker]}
    result['browser_specific_settings'] = {'gecko': GECKO}
    return result


def check_paths(manifest):
    scripts = manifest['background'].get('scripts', [manifest['background'].get('service_worker')])
    for entry in manifest['content_scripts']:
        scripts = scripts + entry['js']
    missing = [name for name in scripts if not (ROOT / name).is_file()]
    if missing:
        raise SystemExit('Missing files: ' + ', '.join(missing))


def main():
    manifest = json.loads((ROOT / 'manifest.json').read_text(encoding='utf-8'))
    DIST.mkdir(exist_ok=True)
    for name, data in (('chrome', manifest), ('firefox', firefox_manifest(manifest))):
        check_paths(data)
        out = DIST / f"subcontext-{name}-{manifest['version']}.zip"
        with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as archive:
            archive.writestr('manifest.json', json.dumps(data, ensure_ascii=False, indent=2))
            for path, rel in package_files():
                archive.write(path, rel)
        print(out.relative_to(ROOT).as_posix(), f'{out.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
