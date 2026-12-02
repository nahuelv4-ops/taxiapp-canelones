from pathlib import Path
import argparse

import qrcode
from qrcode.constants import ERROR_CORRECT_Q
from qrcode.image.svg import SvgPathImage
from PIL import Image, ImageDraw, ImageFont


DEFAULT_URL = "https://taxiapp-canelones.web.app/pasajeros.html"


def build_qr(url, image_factory=None):
    code = qrcode.QRCode(
        error_correction=ERROR_CORRECT_Q,
        box_size=16,
        border=4,
        image_factory=image_factory,
    )
    code.add_data(url)
    code.make(fit=True)
    return code


def font(name, size):
    path = Path("C:/Windows/Fonts") / name
    try:
        return ImageFont.truetype(str(path), size)
    except OSError:
        return ImageFont.load_default()


def centered(draw, canvas, text, y, selected_font, fill):
    bounds = draw.textbbox((0, 0), text, font=selected_font)
    x = (canvas.width - (bounds[2] - bounds[0])) // 2
    draw.text((x, y), text, font=selected_font, fill=fill)


def main():
    parser = argparse.ArgumentParser(description="Genera el QR definitivo de TaxiApp Canelones.")
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--output", default="materiales")
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    qr = build_qr(args.url)
    image = qr.make_image(fill_color="#111111", back_color="white").convert("RGB")
    canvas = Image.new("RGB", (image.width + 144, image.height + 310), "white")
    draw = ImageDraw.Draw(canvas)
    centered(draw, canvas, "TaxiApp Canelones", 42, font("arialbd.ttf", 48), "#17191b")
    centered(draw, canvas, "Escaneá para solicitar o reservar un viaje", 106, font("arial.ttf", 27), "#41484a")
    canvas.paste(image, ((canvas.width - image.width) // 2, 168))
    centered(draw, canvas, "La central confirmará la disponibilidad", 178 + image.height, font("arial.ttf", 27), "#41484a")

    png = output / "TaxiApp_Canelones_QR.png"
    svg = output / "TaxiApp_Canelones_QR.svg"
    url_file = output / "TaxiApp_Canelones_URL.txt"
    canvas.save(png, format="PNG", optimize=True)
    svg_qr = build_qr(args.url, SvgPathImage).make_image(fill_color="#111111", back_color="white")
    svg.write_bytes(svg_qr.to_string(encoding="unicode").encode("utf-8"))
    url_file.write_text(args.url + "\n", encoding="utf-8")
    print(f"URL={args.url}")
    print(f"PNG={png} ({canvas.width}x{canvas.height})")
    print(f"SVG={svg}")


if __name__ == "__main__":
    main()
