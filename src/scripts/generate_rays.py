import sys
import os
import argparse
import math
import random
import subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont

def hex_to_rgb(hex_str, default=(225, 29, 72)):
    try:
        hex_str = hex_str.strip().lstrip('#')
        if len(hex_str) == 6:
            return tuple(int(hex_str[i:i+2], 16) for i in (0, 2, 4))
        elif len(hex_str) == 3:
            return tuple(int(hex_str[i]*2, 16) for i in (0, 1, 2))
    except Exception:
        pass
    return default

def get_font(size):
    font_candidates = [
        "C:/Windows/Fonts/seguiemj.ttf", # Segoe UI Emoji (supports ❤️, 🙏, etc.)
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/calibrib.ttf",
        "C:/Windows/Fonts/tahoma.ttf",
    ]
    for fp in font_candidates:
        if os.path.exists(fp):
            try:
                return ImageFont.truetype(fp, size)
            except Exception:
                continue
    return ImageFont.load_default()

def generate_gif():
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--banner_text", default="ONE LIKE ❤️")
    parser.add_argument("--banner_color", default="#E11D48")
    parser.add_argument("--text_color", default="#FFFFFF")
    parser.add_argument("--banner_height", type=int, default=160)
    parser.add_argument("--font_size", type=int, default=64)
    parser.add_argument("--interval", type=float, default=0.70)
    parser.add_argument("--fps", type=int, default=12)
    parser.add_argument("--mode", default="bg_rainbow_sparks") # 'bg_rainbow_sparks', 'bg_divine_rays', 'bg_celestial_beams', 'bg_shake', 'full_blink'
    args = parser.parse_args()

    total_w, total_h = 1080, 1080
    banner_h = max(100, min(250, args.banner_height))
    img_h = total_h - banner_h
    banner_rgb = hex_to_rgb(args.banner_color, (225, 29, 72))
    text_rgb = hex_to_rgb(args.text_color, (255, 255, 255))

    # 1. Load source image and fit within 1080 x img_h
    src_img = Image.open(args.image).convert("RGBA")
    src_w, src_h = src_img.size
    scale = min(total_w / src_w, img_h / src_h)
    fit_w, fit_h = int(src_w * scale), int(src_h * scale)
    fit_img = src_img.resize((fit_w, fit_h), Image.Resampling.LANCZOS)
    
    base_img = Image.new("RGBA", (total_w, img_h), (10, 11, 14, 255))
    paste_x = (total_w - fit_w) // 2
    paste_y = (img_h - fit_h) // 2
    base_img.paste(fit_img, (paste_x, paste_y))

    # 2. Render Top Banner (Solid color + centered bold text with emoji)
    banner = Image.new("RGB", (total_w, banner_h), banner_rgb)
    bdraw = ImageDraw.Draw(banner)
    font = get_font(args.font_size)
    banner_text = args.banner_text or "ONE LIKE ❤️"
    try:
        bbox = bdraw.textbbox((0, 0), banner_text, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
    except Exception:
        tw, th = 400, 60
    bdraw.text(((total_w - tw) // 2, (banner_h - th) // 2 - 4), banner_text, fill=text_rgb, font=font)

    # 3. Create Frames
    frames = []
    fps = max(8, min(16, args.fps))
    duration_ms = max(50, int(1000 / fps))
    num_frames = max(6, int(args.interval * fps))

    cx = total_w // 2
    cy = int(img_h * 0.44) # Center behind body/head

    if args.mode == "bg_rainbow_sparks":
        # Multi-colored 360 degree sparkler rays shooting outward from behind Jesus
        # Exactly matching PicMix reference image
        rainbow_colors = [
            (0, 180, 255),   # Cyan
            (40, 80, 255),   # Deep Blue
            (80, 240, 100),  # Emerald Green
            (240, 255, 60),  # Yellow
            (255, 140, 40),  # Orange
            (220, 60, 255),  # Violet/Magenta
        ]
        num_sparks = 320
        random.seed(101)
        spark_data = []
        for i in range(num_sparks):
            ang = (i / num_sparks) * 2 * math.pi
            base_r = random.randint(150, 240)
            length = random.randint(300, 680)
            col = rainbow_colors[int((ang / (2 * math.pi)) * len(rainbow_colors)) % len(rainbow_colors)]
            width = random.randint(2, 4)
            spark_data.append((ang, base_r, length, col, width))

        # Face/Subject Protection Mask: Oval keeping center subject intact
        body_mask = Image.new("L", (total_w, img_h), 255)
        bmdraw = ImageDraw.Draw(body_mask)
        # Clear hole for head & face
        bmdraw.ellipse([(cx - 240, cy - 250), (cx + 240, cy + 250)], fill=0)
        # Clear hole for chest & shoulders
        bmdraw.ellipse([(cx - 380, cy + 150), (cx + 380, cy + 780)], fill=0)
        body_mask_soft = body_mask.filter(ImageFilter.GaussianBlur(radius=28))

        for f in range(num_frames):
            ray_layer = Image.new("RGBA", (total_w, img_h), (0, 0, 0, 0))
            rdraw = ImageDraw.Draw(ray_layer)
            # Pulse outward
            pulse_offset = int(25 * math.sin(f * (2 * math.pi / num_frames)))
            rot_offset = f * (2 * math.pi / (num_sparks * 2))

            for (ang, base_r, length, col, width) in spark_data:
                a = ang + rot_offset
                r1 = base_r + pulse_offset
                r2 = r1 + length
                x1 = cx + r1 * math.cos(a)
                y1 = cy + r1 * math.sin(a)
                x2 = cx + r2 * math.cos(a)
                y2 = cy + r2 * math.sin(a)
                rdraw.line([(x1, y1), (x2, y2)], fill=col + (190,), width=width)
                # glowing tip
                rdraw.ellipse([(x2-3, y2-3), (x2+3, y2+3)], fill=(255, 255, 255, 230))

            ray_soft = ray_layer.filter(ImageFilter.GaussianBlur(radius=3))
            ray_comb = Image.alpha_composite(ray_layer, ray_soft)

            # Apply mask so rays only fan out in background around the subject
            ray_masked = ray_comb.copy()
            ray_masked.putalpha(ImageChops.multiply(ray_comb.split()[3], body_mask_soft))

            # Composite: base image + background rainbow sparks
            comp = Image.alpha_composite(base_img, ray_masked)

            # Outer glowing white aura around the silhouette
            halo_layer = Image.new("RGBA", (total_w, img_h), (0, 0, 0, 0))
            hdraw = ImageDraw.Draw(halo_layer)
            hdraw.ellipse([(cx - 230, cy - 240), (cx + 230, cy + 270)], outline=(255, 255, 255, 140), width=18)
            halo_soft = halo_layer.filter(ImageFilter.GaussianBlur(radius=12))
            comp = Image.alpha_composite(comp, halo_soft)

            card = Image.new("RGB", (total_w, total_h), (0, 0, 0))
            card.paste(banner, (0, 0))
            card.paste(comp.convert("RGB"), (0, banner_h))
            frames.append(card)

    elif args.mode == "bg_divine_rays":
        # Golden Sunburst Beams + Halo Ring behind head (Like video 2 & 3 references)
        head_cy = int(img_h * 0.28)
        num_rays = 36
        step = (2 * math.pi) / num_rays
        radius = 1350

        # Mask keeping person in foreground
        body_mask = Image.new("L", (total_w, img_h), 255)
        bmdraw = ImageDraw.Draw(body_mask)
        # Erase over head and body
        bmdraw.ellipse([(cx - 150, head_cy + 80), (cx + 150, head_cy + 340)], fill=0)
        bmdraw.ellipse([(cx - 260, head_cy + 320), (cx + 260, head_cy + 750)], fill=0)
        body_mask_soft = body_mask.filter(ImageFilter.GaussianBlur(radius=30))

        for f in range(num_frames):
            rot = f * (step / num_frames)

            # 1. Beams
            ray_layer = Image.new("RGBA", (total_w, img_h), (0, 0, 0, 0))
            rdraw = ImageDraw.Draw(ray_layer)
            for i in range(num_rays):
                a1 = rot + i * step
                a2 = a1 + step * 0.55
                x1 = cx + radius * math.cos(a1)
                y1 = head_cy + radius * math.sin(a1)
                x2 = cx + radius * math.cos(a2)
                y2 = head_cy + radius * math.sin(a2)
                rdraw.polygon([(cx, head_cy), (x1, y1), (x2, y2)], fill=(255, 220, 110, 165))
            rays_soft = ray_layer.filter(ImageFilter.GaussianBlur(radius=8))

            # 2. Halo ring around head
            halo_layer = Image.new("RGBA", (total_w, img_h), (0, 0, 0, 0))
            hdraw = ImageDraw.Draw(halo_layer)
            hr = 155
            hdraw.ellipse([(cx - hr, head_cy - hr), (cx + hr, head_cy + hr)], outline=(255, 235, 140, 230), width=15)
            halo_soft = halo_layer.filter(ImageFilter.GaussianBlur(radius=6))

            # Combine beams + halo
            aura = Image.alpha_composite(rays_soft, halo_soft)

            # Apply mask so beams stay behind head and body
            aura_behind = aura.copy()
            aura_behind.putalpha(ImageChops.multiply(aura.split()[3], body_mask_soft))

            comp = Image.alpha_composite(base_img, aura_behind)

            card = Image.new("RGB", (total_w, total_h), (0, 0, 0))
            card.paste(banner, (0, 0))
            card.paste(comp.convert("RGB"), (0, banner_h))
            frames.append(card)

    elif args.mode == "bg_celestial_beams":
        # Celestial Blue-White streaming rays from cross / top (Like video 1 reference)
        top_cy = int(img_h * 0.20)
        num_rays = 32
        step = (2 * math.pi) / num_rays
        radius = 1350

        body_mask = Image.new("L", (total_w, img_h), 255)
        bmdraw = ImageDraw.Draw(body_mask)
        bmdraw.ellipse([(cx - 180, top_cy + 120), (cx + 180, top_cy + 400)], fill=0)
        bmdraw.ellipse([(cx - 280, top_cy + 380), (cx + 280, top_cy + 750)], fill=0)
        body_mask_soft = body_mask.filter(ImageFilter.GaussianBlur(radius=30))

        for f in range(num_frames):
            rot = f * (step / num_frames)
            ray_layer = Image.new("RGBA", (total_w, img_h), (0, 0, 0, 0))
            rdraw = ImageDraw.Draw(ray_layer)
            for i in range(num_rays):
                a1 = rot + i * step
                a2 = a1 + step * 0.45
                x1 = cx + radius * math.cos(a1)
                y1 = top_cy + radius * math.sin(a1)
                x2 = cx + radius * math.cos(a2)
                y2 = top_cy + radius * math.sin(a2)
                # Pure celestial blue-white
                col = (200, 235, 255, 175) if (i % 2 == 0) else (110, 180, 255, 150)
                rdraw.polygon([(cx, top_cy), (x1, y1), (x2, y2)], fill=col)
            rays_soft = ray_layer.filter(ImageFilter.GaussianBlur(radius=7))

            # Masked
            aura_behind = rays_soft.copy()
            aura_behind.putalpha(ImageChops.multiply(rays_soft.split()[3], body_mask_soft))
            comp = Image.alpha_composite(base_img, aura_behind)

            card = Image.new("RGB", (total_w, total_h), (0, 0, 0))
            card.paste(banner, (0, 0))
            card.paste(comp.convert("RGB"), (0, banner_h))
            frames.append(card)

    elif args.mode == "bg_shake":
        half = num_frames // 2
        for f in range(num_frames):
            card = Image.new("RGB", (total_w, total_h), (0, 0, 0))
            card.paste(banner, (0, 0))
            if f < half:
                card.paste(base_img.convert("RGB"), (0, banner_h))
            else:
                shaken = base_img.resize((int(total_w * 1.04), int(img_h * 1.04)), Image.Resampling.LANCZOS)
                crop_x = (shaken.width - total_w) // 2
                crop_y = (shaken.height - img_h) // 2
                shaken_crop = shaken.crop((crop_x, crop_y, crop_x + total_w, crop_y + img_h))
                card.paste(shaken_crop.convert("RGB"), (0, banner_h))
            frames.append(card)

    else: # full_blink
        half = num_frames // 2
        for f in range(num_frames):
            card = Image.new("RGB", (total_w, total_h), (0, 0, 0))
            if f < half:
                card.paste(banner, (0, 0))
                card.paste(base_img.convert("RGB"), (0, banner_h))
            frames.append(card)

    # Save animated GIF
    out_dir = os.path.dirname(os.path.abspath(args.output))
    os.makedirs(out_dir, exist_ok=True)
    temp_raw_gif = os.path.join(out_dir, "_temp_raw.gif")

    frames[0].save(
        temp_raw_gif,
        save_all=True,
        append_images=frames[1:],
        duration=duration_ms,
        loop=0,
        optimize=True
    )

    # Run FFmpeg palettegen for crisp, compact YouTube Community GIF
    opt_cmd = [
        "ffmpeg", "-i", temp_raw_gif,
        "-filter_complex", "[0:v]split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3",
        "-y", args.output
    ]
    try:
        subprocess.run(opt_cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if os.path.exists(temp_raw_gif):
            os.remove(temp_raw_gif)
    except Exception:
        if os.path.exists(temp_raw_gif):
            if os.path.exists(args.output):
                os.remove(args.output)
            os.rename(temp_raw_gif, args.output)

    print("SUCCESS")

if __name__ == "__main__":
    generate_gif()
