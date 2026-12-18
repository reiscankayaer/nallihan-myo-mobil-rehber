/*
================================================================================
DOSYA: admin/src/components/AdminIntro.jsx
NE YAPAR?
  Panelin tanıtım ekranıdır: ilk girişte ve üst bardaki "Rehber Turu"
  düğmesiyle açılır. Dört sayfa: lacivert üst alanda panelden görüntüler,
  altın kavisli kenar, altta başlık, kısa metin, altın kapsül noktalar ve
  "Devam Et" / son sayfada altın "Başlayalım". Mobil uygulamanın tanıtım
  ekranıyla aynı dildedir.

  Her sayfada panelin gerçek ekran görüntüsü önde bir MacBook'ta, arkada
  eğik bir tarayıcı penceresinde açık durur. Sayfa değişirken katmanlar
  farklı hızlarda kayar (derinlik etkisi), dururken hafifçe süzülürler.
  Görüntüler public/tanitim/ altındadır. Klavye: sağ/sol oklar sayfa
  değiştirir, Esc kapatır. "Hareketi azalt" açıksa geçişler ve halkalar durur
  (bkz. index.css). Kapanınca görüldü bilgisi yerel depoya yazılır.
================================================================================
*/
import { useCallback, useEffect, useRef, useState } from "react";
import { markAdminTourSeen } from "../utils/adminTourStorage.js";

const SLIDES = [
  {
    laptop: { src: "/tanitim/dashboard.jpg", alt: "Gösterge paneli" },
    window: { src: "/tanitim/login.jpg", alt: "Yönetim paneli giriş ekranı" },
    title: "Yönetim Paneli",
    body: "Mobil rehber, duyurular, yemekhane, yurtlar ve tüm içerikleri tek noktadan yönetin.",
  },
  {
    laptop: {
      src: "/tanitim/yonetim.jpg",
      alt: "Okul yönetimi ve kadro listesi",
    },
    window: { src: "/tanitim/ulasim.jpg", alt: "Ulaşım sefer tarifeleri" },
    title: "Kadro ve Ulaşım Yönetimi",
    body: "Akademik kadro bilgilerini ve güncel ulaşım sefer tarifelerini kolayca güncelleyin.",
  },
  {
    laptop: {
      src: "/tanitim/takvim.jpg",
      alt: "Akademik takvim yükleme ekranı",
    },
    window: {
      src: "/tanitim/yemekhane.jpg",
      alt: "Yemekhane menü yükleme ekranı",
    },
    title: "Takvim ve Yemekhane",
    body: "Akademik takvimi ve aylık yemek menüsü dosyalarını yükleyip anında yayınlayın.",
  },
  {
    laptop: {
      src: "/tanitim/yurtlar.jpg",
      alt: "Yurtlar ve pansiyonlar listesi",
    },
    window: { src: "/tanitim/gezi.jpg", alt: "Gezilecek yerler ekranı" },
    title: "Yurtlar ve Gezi Rehberi",
    body: "Öğrenci yurtlarını, pansiyonları ve Nallıhan gezi noktalarını anlık yönetin.",
  },
];

const LAST = SLIDES.length - 1;

export default function AdminIntro({ onClose }) {
  const [index, setIndex] = useState(0);
  const primaryRef = useRef(null);
  const isLast = index === LAST;

  const close = useCallback(() => {
    markAdminTourSeen();
    onClose?.();
  }, [onClose]);

  const go = useCallback((next) => {
    setIndex(Math.max(0, Math.min(LAST, next)));
  }, []);

  useEffect(() => {
    primaryRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") go(index + 1);
      else if (event.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, go, index]);

  // Dokunmatik kaydırma: yatay çekme 50px'i geçerse sayfa değişir
  const touchStart = useRef(null);
  const onTouchStart = (event) => {
    touchStart.current = event.touches[0].clientX;
  };
  const onTouchEnd = (event) => {
    if (touchStart.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) > 50) go(index + (delta < 0 ? 1 : -1));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Yönetim paneli tanıtımı"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050B1A]/70 backdrop-blur-sm sm:p-6"
    >
      <div
        className="intro-card relative flex h-full w-full flex-col overflow-hidden bg-white sm:h-[min(860px,94vh)] sm:max-w-[460px] sm:rounded-[28px] sm:shadow-[0_30px_80px_rgba(0,0,0,0.45)]"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {/* Lacivert üst alan: halkalar, görüntüler ve altın kavis */}
        <div className="relative min-h-0 flex-[1.25] bg-[#0E1C3D]">
          <IntroRings />

          <div className="absolute inset-x-0 top-0 bottom-10 overflow-hidden">
            {SLIDES.map((slide, i) => (
              <IntroScene
                key={slide.laptop.src}
                slide={slide}
                offset={i - index}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={close}
            className="absolute top-4 right-5 z-10 rounded-full px-2 py-1 text-[17px] font-medium text-[#DFC88A] hover:text-[#EBD9A8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#DFC88A]"
          >
            Atla
          </button>

          <svg
            aria-hidden="true"
            viewBox="0 0 400 48"
            preserveAspectRatio="none"
            className="absolute inset-x-0 -bottom-px h-12 w-full"
          >
            <defs>
              <linearGradient id="intro-gold" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#C9A43E" />
                <stop offset="0.5" stopColor="#E9CF7A" />
                <stop offset="1" stopColor="#C9A43E" />
              </linearGradient>
            </defs>
            <path d="M0 8 Q200 72 400 8 L400 48 L0 48 Z" fill="#FFFFFF" />
            <path
              d="M0 8 Q200 72 400 8"
              fill="none"
              stroke="url(#intro-gold)"
              strokeWidth="3.5"
            />
          </svg>
        </div>

        {/* Beyaz alt alan: başlık, metin, noktalar ve düğme */}
        <div className="flex flex-col items-center px-7 pt-5 pb-7 text-center sm:px-9">
          <div key={index} className="intro-text min-h-[118px]">
            <h2 className="text-[26px] leading-tight font-bold tracking-tight text-[#12234A]">
              {SLIDES[index].title}
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-500">
              {SLIDES[index].body}
            </p>
          </div>

          <div
            className="mt-5 flex items-center gap-2.5"
            role="tablist"
            aria-label="Tanıtım sayfaları"
          >
            {SLIDES.map((slide, i) => (
              <button
                key={slide.title}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`${i + 1}. sayfa: ${slide.title}`}
                onClick={() => go(i)}
                className={[
                  "intro-dot h-2.5 rounded-full",
                  i === index
                    ? "w-7 bg-[#D4AF37]"
                    : "w-2.5 bg-slate-200 hover:bg-slate-300",
                ].join(" ")}
              />
            ))}
          </div>

          <button
            ref={primaryRef}
            type="button"
            onClick={() => (isLast ? close() : go(index + 1))}
            className={[
              "mt-7 h-14 w-full rounded-2xl text-[17px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]",
              isLast
                ? "bg-[#D4AF37] text-[#12234A] hover:bg-[#DDBB4C]"
                : "bg-[#12234A] text-white hover:bg-[#1A3166]",
            ].join(" ")}
          >
            {isLast ? "Başlayalım" : "Devam Et"}
          </button>
        </div>
      </div>
    </div>
  );
}

/*
  Bir sayfanın sahnesi. offset: bu sayfanın şu anki sayfaya uzaklığı
  (0 görünen, -1 solda, 1 sağda). Arka pencere yavaş, MacBook hızlı kayar;
  böylece geçişte derinlik hissi oluşur. İç katmanlar sürekli hafifçe süzülür.
*/
function IntroScene({ slide, offset }) {
  const active = offset === 0;
  const layer = (depth) => ({
    transform: `translateX(${offset * depth}%)`,
    opacity: Math.max(0, 1 - Math.abs(offset)),
  });
  return (
    <div
      className="absolute inset-0"
      aria-hidden={!active}
      style={{ visibility: Math.abs(offset) > 1 ? "hidden" : "visible" }}
    >
      <div className="absolute inset-x-0 top-[54%] aspect-[10/8] max-h-full -translate-y-1/2">
        {/* Arka: eğik tarayıcı penceresi */}
        <div
          className="intro-layer absolute top-[6%] left-[5%] w-[64%]"
          style={layer(120)}
        >
          <div
            className="intro-float-slow"
            style={{ transform: "rotate(-6deg)" }}
          >
            <BrowserWindow shot={slide.window} />
          </div>
        </div>
        {/* Ön: MacBook */}
        <div
          className="intro-layer absolute right-[3%] bottom-[6%] w-[80%]"
          style={layer(150)}
        >
          <div className="intro-float">
            <MacBook shot={slide.laptop} />
          </div>
        </div>
      </div>
    </div>
  );
}

function BrowserWindow({ shot }) {
  return (
    <div className="overflow-hidden rounded-[10px] border-2 border-[#D4AF37] bg-white shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
      <div className="flex h-[14px] items-center gap-[3px] border-b border-slate-200 bg-slate-100 px-[6px]">
        <span className="h-[5px] w-[5px] rounded-full bg-[#FF5F57]" />
        <span className="h-[5px] w-[5px] rounded-full bg-[#FEBC2E]" />
        <span className="h-[5px] w-[5px] rounded-full bg-[#28C840]" />
        <span className="mx-auto h-[6px] w-2/5 rounded-full bg-slate-200" />
      </div>
      <img
        src={shot.src}
        alt={shot.alt}
        draggable="false"
        className="block aspect-[16/10] w-full object-cover object-top select-none"
      />
    </div>
  );
}

// Ekran (ince siyah çerçeve, kamera noktası) ve gümüş gövdeden oluşan dizüstü çizimi
function MacBook({ shot }) {
  return (
    <div className="drop-shadow-[0_22px_30px_rgba(0,0,0,0.5)]">
      <div className="mx-[7%] rounded-t-[12px] bg-[#0B0D12] p-[2.2%] pb-[3%] ring-1 ring-[#D4AF37]/70">
        <div className="relative overflow-hidden rounded-[3px] bg-white">
          <span className="absolute top-[1.5%] left-1/2 z-10 h-[5px] w-[5px] -translate-x-1/2 rounded-full bg-[#1F2937]" />
          <img
            src={shot.src}
            alt={shot.alt}
            draggable="false"
            className="block aspect-[16/10] w-full object-cover object-top select-none"
          />
        </div>
      </div>
      <div className="relative h-[10px] rounded-b-[10px] bg-gradient-to-b from-[#E6E8EC] via-[#C9CDD4] to-[#9CA3AF]">
        <span className="absolute top-0 left-1/2 h-[4px] w-[16%] -translate-x-1/2 rounded-b-[6px] bg-[#A8AEB8]" />
      </div>
    </div>
  );
}

// Üst alandaki çok yavaş dönen ince altın halkalar (yalnızca süs)
function IntroRings() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <div className="absolute top-1/2 left-1/2 h-[140%] w-[140%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(circle,rgba(212,175,55,0.16)_0%,rgba(14,28,61,0)_55%)]" />
      <svg
        viewBox="0 0 600 600"
        className="login-spin absolute top-1/2 left-1/2 h-[180%] w-[180%]"
      >
        <g fill="none" stroke="rgba(223,200,138,0.16)" strokeWidth="1">
          <circle cx="210" cy="330" r="170" />
          <circle cx="420" cy="230" r="140" />
          <circle cx="330" cy="470" r="210" stroke="rgba(223,200,138,0.1)" />
        </g>
      </svg>
    </div>
  );
}
