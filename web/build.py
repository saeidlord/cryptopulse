#!/usr/bin/env python3
"""ساخت فایل تک‌تکه dist/index.html از پوشه web/.

این اسکریپت همان کاری را برعکس می‌کند که برای ماژولار کردن انجام شد:
فایل‌های styles.css و js/*.js را دقیقاً به همان ترتیب به داخل index.html
برمی‌گرداند تا خروجی با assets/index.html اصلی (داخل APK) یکسان باشد.

اجرا:
    python3 web/build.py
خروجی:
    web/dist/index.html
"""
from pathlib import Path
import sys

WEB = Path(__file__).resolve().parent
TEMPLATE = WEB / "index.html"
OUT = WEB / "dist" / "index.html"

# جایگاه هر فایل بیرونی در قالب index.html -> (نوع، مسیر فایل)
# ترتیب این دیکشنری همان ترتیب جایگذاری است؛ چون هر جایگاه فقط یک بار در
# قالب وجود دارد، ترتیب اجرا اثری روی نتیجه ندارد.
INLINE = [
    ('<link rel="stylesheet" href="styles.css">', "style", WEB / "styles.css"),
    ('<script src="js/header-share.js"></script>', "script", WEB / "js" / "header-share.js"),
    ('<script src="js/error-logger.js"></script>', "script", WEB / "js" / "error-logger.js"),
    ('<script src="js/app.js"></script>', "script", WEB / "js" / "app.js"),
    ('<script src="js/settings-categories.js"></script>', "script", WEB / "js" / "settings-categories.js"),
]


def main() -> int:
    if not TEMPLATE.is_file():
        print(f"خطا: قالب پیدا نشد: {TEMPLATE}", file=sys.stderr)
        return 1
    html = TEMPLATE.read_text(encoding="utf-8")

    for tag, kind, path in INLINE:
        count = html.count(tag)
        if count != 1:
            print(f"خطا: جایگاه {tag} باید دقیقاً یک بار در index.html باشد (پیدا شد: {count})", file=sys.stderr)
            return 1
        if not path.is_file():
            print(f"خطا: فایل پیدا نشد: {path}", file=sys.stderr)
            return 1
        body = path.read_text(encoding="utf-8")
        if kind == "style":
            open_tag, close_tag = "<style>", "</style>"
        else:
            open_tag, close_tag = "<script>", "</script>"
        if close_tag in body:
            print(f"خطا: {path.name} شامل {close_tag} است و درون‌ریزی امن نیست.", file=sys.stderr)
            return 1
        html = html.replace(tag, open_tag + body + close_tag, 1)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = html.encode("utf-8")
    OUT.write_bytes(data)
    print(f"ساخته شد: {OUT} ({len(data):,} بایت)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
