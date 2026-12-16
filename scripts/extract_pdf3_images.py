import io
import os
from PIL import Image
from pypdf import PdfReader

PDF_PATH = r"C:\Users\HP\.gemini\antigravity\brain\86d0dabf-7792-42d8-a4ab-f91516368b00\.user_uploaded\media_1797300180515_ae33c685.pdf"
OUT_DIR = r"C:\Users\HP\.gemini\antigravity\brain\86d0dabf-7792-42d8-a4ab-f91516368b00\scratch\pdf3_pages"


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    reader = PdfReader(PDF_PATH)
    total_pages = len(reader.pages)
    print(f"Total PDF #3 pages: {total_pages}")

    created_files = []
    for idx, page in enumerate(reader.pages):
        page_num = idx + 1
        images = list(page.images)
        if not images:
            raise RuntimeError(f"PDF page {page_num} has no embedded images!")

        primary = max(images, key=lambda im: len(im.data))
        pil_img = Image.open(io.BytesIO(primary.data)).convert("RGB")
        w, h = pil_img.size

        # All 59 pages of PDF #3 are two-page spreads (printed pp. 182-299).
        left_end = min(w, int(w * 0.525)) if w >= 1000 else w // 2 + 20
        right_start = max(0, int(w * 0.475)) if w >= 1000 else max(0, w // 2 - 20)

        left_crop = pil_img.crop((0, 0, left_end, h))
        right_crop = pil_img.crop((right_start, 0, w, h))

        left_path = os.path.join(OUT_DIR, f"p3_{page_num:02d}_L.jpg")
        right_path = os.path.join(OUT_DIR, f"p3_{page_num:02d}_R.jpg")
        left_crop.save(left_path, quality=95)
        right_crop.save(right_path, quality=95)
        created_files.extend([left_path, right_path])

    print(f"Successfully generated {len(created_files)} crop files in {OUT_DIR}")


if __name__ == "__main__":
    main()
