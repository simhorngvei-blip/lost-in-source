"""Prepare a reviewed source snapshot without Git history, secrets or runtime data."""
from pathlib import Path
import hashlib
import json
import re
import shutil
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
destination = root.parents[2] / 'output' / 'lost-in-source-release-2026-12-02'
files = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], cwd=root).decode().split('\0')
patterns = [rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----', rb'\bgh[pousr]_[A-Za-z0-9]{30,}', rb'\bgithub_pat_[A-Za-z0-9_]{40,}', rb'\bsb_secret_[A-Za-z0-9_-]{20,}', rb'\bAIza[A-Za-z0-9_-]{35}\b']
excluded = {'.firebaserc', 'web/public/app-config.json', 'web/public/firebase-config.json', 'androidApp/google-services.json', 'scripts/android-attestation.cjs', 'scripts/publish-source-release.cjs', 'scripts/cleanup-synthetic-acceptance.cjs'}
manifest = []
for name in sorted(set(files)):
    if not name or name in excluded or name.startswith('backlog-') or (name.startswith('design/') and not name.endswith('.md')):
        continue
    path = root / name
    if not path.is_file() or path.is_symlink():
        continue
    data = path.read_bytes()
    if len(data) < 8 * 1024 * 1024 and b'\0' not in data:
        scanned = data
        if name == 'tests/portable.test.ts':
            scanned = scanned.replace(b'sb_' + b'secret_synthetic_fixture_key', b'[explicit test fixture]')
        if any(re.search(pattern, scanned) for pattern in patterns):
            raise SystemExit('Source release blocked: credential-like content in ' + name)
    target = destination / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(path, target)
    manifest.append({'path': name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
(destination / '.firebaserc').write_text('{"projects":{"default":"demo-tripproof"}}\n', encoding='utf-8')
archive = destination.with_suffix('.zip')
with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as bundle:
    # Package only the reviewed manifest, never stale files from an earlier run.
    for entry in manifest:
        bundle.write(destination / entry['path'], entry['path'])
    bundle.write(destination / '.firebaserc', '.firebaserc')
report = {'date': '2026-12-02', 'license': 'MIT for original code; third-party notices apply', 'credential_pattern_scan': 'passed', 'excluded_live_configuration_and_operator_tools': sorted(excluded), 'excluded_evidence': ['backlog-*', 'design/* except Markdown'], 'git_history_included': False, 'source_directory': str(destination), 'archive': str(archive), 'files': manifest}
report_path = root.parent / 'source-release-manifest-2026-12-02.json'
report_path.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'files': len(manifest), 'bytes': archive.stat().st_size, 'source': str(destination), 'archive': str(archive), 'credential_scan': 'passed'}))
