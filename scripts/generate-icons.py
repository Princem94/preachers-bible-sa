import os
import sys
from PIL import Image, ImageDraw, ImageFont

VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.4.0"

BG_COLOR = (37, 27, 43, 255)      # #251B2B deep plum
GOLD_COLOR = (185, 163, 139, 255) # #B9A38B warm gold
GREY_COLOR = (168, 162, 173, 255) # #A8A2AD soft muted grey

def find_font_path(bold=False):
    candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/system/fonts/NotoSerif-Bold.ttf",
            "/system/fonts/Roboto-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/system/fonts/Roboto-Regular.ttf",
        ]
    )
    for path in candidates:
        if os.path.exists(path):
            return path
    return None

def fit_font_to_width(draw, text, target_width, bold=False):
    font_path = find_font_path(bold=bold)
    if not font_path:
        return ImageFont.load_default()
    lo, hi = 12, 800
    best = ImageFont.truetype(font_path, lo)
    while lo <= hi:
        mid = (lo + hi) // 2
        font = ImageFont.truetype(font_path, mid)
        bbox = draw.textbbox((0, 0), text, font=font)
        w = bbox[2] - bbox[0]
        if w <= target_width:
            best = font
            lo = mid + 1
        else:
            hi = mid - 1
    return best

def build_icon(target_size, out_path):
    scale = 4
    size = target_size * scale
    img = Image.new("RGBA", (size, size), BG_COLOR)
    draw = ImageDraw.Draw(img)

    # Bordered square around the cross
    box_size = int(size * 0.44)
    stroke = max(12, int(size * 0.026))
    left = (size - box_size) // 2
    top = int(size * 0.14)
    right = left + box_size
    bottom = top + box_size

    draw.rectangle([left, top, right, bottom], outline=GOLD_COLOR, width=stroke)

    # Cross centered inside the bordered square
    cx = size // 2
    cross_top = top + int(box_size * 0.14)
    cross_bottom = bottom - int(box_size * 0.14)
    cross_arm_y = top + int(box_size * 0.36)
    arm_half_w = int(box_size * 0.24)
    bar_w = max(16, int(size * 0.032))

    draw.rectangle(
        [cx - bar_w // 2, cross_top, cx + (bar_w - bar_w // 2), cross_bottom],
        fill=GOLD_COLOR,
    )
    draw.rectangle(
        [cx - arm_half_w, cross_arm_y - bar_w // 2, cx + arm_half_w, cross_arm_y + (bar_w - bar_w // 2)],
        fill=GOLD_COLOR,
    )

    # "PreacherSA" spans the exact outer width of the box border around the cross
    title_text = "PreacherSA"
    title_font = fit_font_to_width(draw, title_text, box_size, bold=True)
    t_bbox = draw.textbbox((0, 0), title_text, font=title_font)
    t_w, t_h = t_bbox[2] - t_bbox[0], t_bbox[3] - t_bbox[1]
    title_x = left - t_bbox[0] + (box_size - t_w) // 2
    title_y = bottom + int(size * 0.048) - t_bbox[1]
    draw.text((title_x, title_y), title_text, fill=GOLD_COLOR, font=title_font)

    # "version X.Y.Z" is smaller (~54% of box width) and rendered in grey
    ver_text = f"version {VERSION}"
    ver_font = fit_font_to_width(draw, ver_text, int(box_size * 0.54), bold=False)
    v_bbox = draw.textbbox((0, 0), ver_text, font=ver_font)
    v_w = v_bbox[2] - v_bbox[0]
    ver_x = left - v_bbox[0] + (box_size - v_w) // 2
    ver_y = (bottom + int(size * 0.048) + t_h + int(size * 0.030)) - v_bbox[1]
    draw.text((ver_x, ver_y), ver_text, fill=GREY_COLOR, font=ver_font)

    final_img = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
    final_img.save(out_path, "PNG", optimize=True)
    print(f"✓ Generated {out_path} ({target_size}x{target_size}) for v{VERSION}")

if __name__ == "__main__":
    build_icon(192, "icon-192.png")
    build_icon(512, "icon-512.png")
