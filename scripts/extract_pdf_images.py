import io
import os
from PIL import Image, ImageEnhance
from pypdf import PdfReader

PDF_PATH = r"C:\Users\HP\.gemini\antigravity\brain\86d0dabf-7792-42d8-a4ab-f91516368b00\.user_uploaded\media_1797162758035_1f62b958.pdf"
OUT_DIR = r"C:\Users\HP\.gemini\antigravity\brain\86d0dabf-7792-42d8-a4ab-f91516368b00\scratch\pdf_pages"


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    reader = PdfReader(PDF_PATH)
    total_pages = len(reader.pages)
    print(f"Total PDF pages: {total_pages}")

    created_files = []
    zoom_targets = {7, 12, 33, 38}

    for idx, page in enumerate(reader.pages):
        page_num = idx + 1
        images = list(page.images)
        if not images:
            raise RuntimeError(f"PDF page {page_num} has no embedded images!")

        # Pick largest image on the page (ignores small watermark banner X1.jpg)
        primary = max(images, key=lambda im: len(im.data))
        pil_img = Image.open(io.BytesIO(primary.data)).convert("RGB")
        w, h = pil_img.size

        if page_num == 1:
            out_path = os.path.join(OUT_DIR, "pdf_01_cover.jpg")
            pil_img.save(out_path, quality=95)
            created_files.append(out_path)
            print(f"p.{page_num:02d}: saved cover {w}x{h} -> {out_path}")
            continue

        # Pages 2..59 are two-page spreads (approx 1653x1240)
        # Overlap slightly in center to ensure no text near binding edge is clipped
        left_end = min(w, 865) if w >= 1200 else w // 2 + 20
        right_start = max(0, 790) if w >= 1200 else max(0, w // 2 - 20)

        left_crop = pil_img.crop((0, 0, left_end, h))
        right_crop = pil_img.crop((right_start, 0, w, h))

        left_path = os.path.join(OUT_DIR, f"pdf_{page_num:02d}_L.jpg")
        right_path = os.path.join(OUT_DIR, f"pdf_{page_num:02d}_R.jpg")
        left_crop.save(left_path, quality=95)
        right_crop.save(right_path, quality=95)
        created_files.extend([left_path, right_path])

        if page_num in zoom_targets:
            lw, lh = left_crop.size
            zoomed = left_crop.resize((lw * 2, lh * 2), Image.Resampling.LANCZOS)
            zoomed = ImageEnhance.Contrast(zoomed).enhance(1.35)
            zoomed = ImageEnhance.Sharpness(zoomed).enhance(1.5)
            zoom_path = os.path.join(OUT_DIR, f"pdf_{page_num:02d}_L_zoom2x.jpg")
            zoomed.save(zoom_path, quality=95)
            created_files.append(zoom_path)
            print(f"p.{page_num:02d}: saved zoom2x crop -> {zoom_path}")

    print(f"Successfully generated {len(created_files)} crop files in {OUT_DIR}")


if __name__ == "__main__":
    main()
