"""
Trim the empty transparent margin off the three brand pictures, IN PLACE, so a logo of a given height really is that height.
Run it after you replace a file in public/brand (it does nothing to a picture that is already trimmed):

    python scripts/trim-brand.py

Files: public/brand/naklo-icon.png, naklo-wordmark.png, naklo-full-wordmark.png
It prints the sizes: put them in components/shared/Logo.tsx (and lib/brandIcon.tsx for the icon) if they changed.
Needs Pillow:  pip install pillow
"""
from pathlib import Path
from PIL import Image

brand = Path(__file__).resolve().parent.parent / "public" / "brand"
for name in ("naklo-icon", "naklo-wordmark", "naklo-full-wordmark"):
    src = brand / f"{name}.png"
    im = Image.open(src).convert("RGBA")
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    out = im.crop(box)
    if out.size != im.size:
        out.save(src, optimize=True)
    print(f"{name}: {im.size[0]}x{im.size[1]} -> {out.size[0]}x{out.size[1]}  ratio {out.size[0] / out.size[1]:.4f}")
