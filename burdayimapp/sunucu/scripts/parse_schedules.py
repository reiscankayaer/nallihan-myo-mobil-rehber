"""
Ders programı PDF'lerini (MYO haftalık program tablosu) JSON'a çevirir.

Kullanım:  python server/scripts/parse_schedules.py pc.pdf elektronik.pdf ... > server/prisma/schedules.json
Gereksinim: pip install pdfplumber

Tablo yapısı: her sayfada iki yarı (1. sınıf | 2. sınıf), sütunlar: No, Saat, Gün, Derslik, Ders Adı.
"Gün" hücresi birleştirilmiş olduğundan sadece blok başında dolu gelir (ör. "PZT Ö.Ö.").
"""
import json
import re
import sys

import pdfplumber

DAYS = {"PZT": 1, "SALI": 2, "ÇRŞ": 3, "ÇAR": 3, "PRŞ": 4, "PER": 4, "CUMA": 5, "CMT": 6}


def norm(s):
    if s is None:
        return ""
    # PDF ligatürü: "YöneƟmi" / "Yöne(cid:415)mi" -> "Yönetimi"
    s = s.replace("\n", " ").replace("Ɵ", "ti").replace("(cid:415)", "ti")
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"^Ek bina", "Ek Bina", s)
    s = re.sub(r"İnkılap T I\s*[-–]?", "İnkılap Tarihi I", s)
    return s.strip()


def parse_day(cell):
    c = norm(cell).upper()
    for k, v in DAYS.items():
        if c.startswith(k):
            return v
    return None


def split_course(name):
    """'Web Tasarım Temelleri (U.T.)' -> ('Web Tasarım Temelleri', 'U.T.')"""
    m = re.match(r"^(.*?)\s*[-–]?\s*\(\s*((?:[A-ZÇĞİÖŞÜ]\.?\s*){2,4})\s*\)\s*[-–]?\s*$", name)
    if m:
        initials = re.findall(r"[A-ZÇĞİÖŞÜ]", m.group(2))
        return m.group(1).strip(" -–"), ".".join(initials) + "."
    return name, None


def parse_half(rows, col0, program_title):
    m = re.match(r"^(.*?)\s+(\d)\.\s*SINIF", program_title)
    program, year = (m.group(1).strip(), int(m.group(2))) if m else (program_title, None)
    slots = []
    day = None
    for row in rows:
        cells = [norm(c) for c in row[col0 : col0 + 5]]
        if len(cells) < 5:
            continue
        _no, saat, gun, derslik, ders = cells
        d = parse_day(gun)
        if d:
            day = d
        tm = re.match(r"^(\d{2}:\d{2})-(\d{2}:\d{2})$", saat)
        if not tm or not ders or day is None:
            continue
        name, instructor = split_course(ders)
        slots.append({"day": day, "start": tm.group(1), "end": tm.group(2), "room": derslik or None, "course": name, "instructor": instructor})
    return {"program": program.title(), "year": year, "slots": slots}


def turkish_title(s):
    # "BİLGİSAYAR PROGRAMCILIĞI" -> "Bilgisayar Programcılığı"
    lower = s.replace("I", "ı").replace("İ", "i").lower()
    return " ".join(w[:1].replace("i", "İ").upper() + w[1:] for w in lower.split())


def main():
    out = []
    for path in sys.argv[1:]:
        with pdfplumber.open(path) as pdf:
            for page in pdf.pages:
                for table in page.extract_tables():
                    header = table[0]
                    halves = [(i, norm(h)) for i, h in enumerate(header) if h and "SINIF" in norm(h)]
                    for col0, title in halves:
                        h = parse_half(table[2:], col0, title)
                        h["program"] = turkish_title(re.sub(r"\s+\d\.\s*SINIF.*$", "", title))
                        h["source"] = path
                        out.append(h)
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
