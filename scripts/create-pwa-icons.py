"""Prepare square app icons from the unchanged DDD logo asset."""
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent.parent
source = Image.open(root / 'src/assets/logo/LOGO DDD.png').convert('RGBA')
output = root / 'public/icons'
output.mkdir(exist_ok=True)
for filename, size, scale in [
    ('icon-192.png', 192, 0.76),
    ('icon-512.png', 512, 0.76),
    ('icon-maskable-512.png', 512, 0.60),
    ('apple-touch-icon.png', 180, 0.76),
]:
    canvas = Image.new('RGBA', (size, size), '#faf8f7')
    logo = ImageOps.contain(source, (round(size * scale), round(size * scale)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(logo, ((size - logo.width) // 2, (size - logo.height) // 2))
    canvas.convert('RGB').save(output / filename, optimize=True)
    print(f'Created {filename} ({size}x{size})')
