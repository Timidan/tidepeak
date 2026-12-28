"""Makes the big pictures in dist/ smaller after a build; the originals stay as they are. Run by `npm run build`."""
import glob, os
from PIL import Image
for f in glob.glob('dist/art/**/*.webp', recursive=True):
    if os.path.getsize(f) > 300_000:
        was = os.path.getsize(f); im = Image.open(f); im.load(); im.save(f + '.new', 'WEBP', quality=82, alpha_quality=95, method=6)
        os.replace(f + '.new', f) if os.path.getsize(f + '.new') < was else os.remove(f + '.new'); print(f, was // 1024, '->', os.path.getsize(f) // 1024, 'KB')
