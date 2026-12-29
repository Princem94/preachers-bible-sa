import sys
from PIL import Image, ImageDraw, ImageFont

VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.4.0"

BG_COLOR = (37, 27, 43, 255)      # #251B2B deep plum
GOLD_COLOR = (185, 163, 139, 255) # #B9A38B warm gold

def load_font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/system/fonts/Roboto-Bold.ttf" if bold else "/system/fonts/Roboto-Regular.ttf",
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except Exception:
            continue
    return ImageFont.load_default()

def build_icon(size, out_path):
    img = Image.new("RGBA", (size, size), BG_COLOR)
    draw = ImageDraw.Draw(img)

    # Bordered square shifted slightly upward to leave balanced room for text below
    box_size = int(size * 0.44)
    stroke = max(4, int(size * 0.026))
    left = (size - box_size) // 2
    top = int(size * 0.16)
    right = left + box_size
    bottom = top + box_size

    draw.rectangle([left, top, right, bottom], outline=GOLD_COLOR, width=stroke)

    # Cross centered inside the bordered square
    cx = size // 2
    cross_top = top + int(box_size * 0.14)
    cross_bottom = bottom - int(box_size * 0.14)
    cross_arm_y = top + int(box_size * 0.36)
    arm_half_w = int(box_size * 0.24)
    bar_w = max(5, int(size * 0.032))

    # Vertical beam
    draw.rectangle(
        [cx - bar_w // 2, cross_top, cx + (bar_w - bar_w // 2), cross_bottom],
        fill=GOLD_COLOR
    )
    # Horizontal beam
    draw.rectangle(
        [cx - arm_half_w, cross_arm_y - bar_w // 2, cx + arm_half_w, cross_arm_y + (bar_w - bar_w // 2)],
        fill=GOLD_COLOR
    )

    # Text under the bordered cross: "PreacherSA" and "version X.Y.Z"
    title_text = "PreacherSA"
    ver_text = f"version {VERSION}"

    title_font = load_font(max(14, int(size * 0.088)), bold=True)
    ver_font = load_font(max(10, int(size * 0.048)), bold=False)

    title_bbox = draw.textbbox((0, 0), title_text, font=title_font)
    title_w = title_bbox[2] - title_bbox[0]
    title_h = title_bbox[3] - title_bbox[1]
    title_y = bottom + int(size * 0.055)
    draw.text(((size - title_w) // 2, title_y), title_text, fill=GOLD_COLOR, font=title_font)

    ver_bbox = draw.textbbox((0, 0), ver_text, font=ver_font)
    ver_w = ver_bbox[2] - ver_bbox[0]
    ver_y = title_y + title_h + int(size * 0.032)
    draw.text(((size - ver_w) // 2, ver_y), ver_text, fill=GOLD_COLOR, font=ver_font)

    img.save(out_path, "PNG")
    print(f"✓ Generated {out_path} ({size}x{size}) for v{VERSION}")

if __name__ == "__main__":
    build_icon(192, "icon-192.png")
    build_icon(512, "icon-512.png")
