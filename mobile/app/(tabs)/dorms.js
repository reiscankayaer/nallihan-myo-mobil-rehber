/*
MİMARİ AÇIKLAMA
Yurtlarımız sekmesi, barınma kayıtlarının listesidir. Üstte başlık ve
kız KYK uyarısı durur. Altında Tümü, KYK, Özel Yurt ve Pansiyon
çipleri, sonra kartlar vardır. Kart yurt adını, tür rozetini, imkan
etiketlerini ve notu gösterir. Ara çeviriciyi, Yol Tarifi haritayı açar.
Sayfa dikey kayar. Dosya adı dorms.js, sekme adıyla birebir eşleşir.

SAHA GERÇEKLİĞİ
Uyarı kutusunun cümlesi kesindir: ilçede kız KYK yurdu yoktur. Canlı
liste doluysa ad, tür, telefon, adres, imkan ve not panel kaydından
gelir. Koleksiyon boş dönerse ekran boş kalmaz; yerel katalogdaki KYK,
kız lojmanı ve pansiyon taslağı gösterilir. Ücret uydurulmaz. Telefonu
veya harita adresi olmayan kartta ilgili düğme kapalıdır.

REAL-TIME VERİ YÖNETİMİ
dormitories koleksiyonu useFirestoreWithCache ile dinlenir. Hafızadaki
son liste önce çizilir. Canlı görüntü gelince liste ve hafıza yenilenir.
Dolu canlı liste, yerel kataloğun yerine geçer. Böylece panelde değişen
alan aynı anda kartta görünür. Bağlantı yoksa son liste kalır ve üstte
çevrimdışı şeridi durur.
*/
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScreenFrame from '../../src/components/ScreenFrame';
import { DORMS } from '../../src/data/dormsData';
import { db } from '../../src/firebase';
import { useTheme } from '../../src/context/ThemeContext';
import { OfflineBanner, useFirestoreWithCache } from '../../src/utils/offlineCache';

const FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'KYK', label: 'KYK' },
  { id: 'Özel Yurt', label: 'Özel Yurt' },
  { id: 'Pansiyon', label: 'Pansiyon' },
];

const LOCAL_TYPE = {
  kyk_male: 'KYK',
  private_male: 'Pansiyon',
  school_female: 'Okul Lojmanı',
};

function readText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function safeHttp(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.toString();
  } catch {
    return '';
  }
}

function amenityList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => readText(item)).filter(Boolean);
  }
  return readText(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function dialTarget(phone) {
  const compact = String(phone || '').replace(/[^\d+]/g, '');
  if (compact.replace(/\+/g, '').length < 3) return '';
  return compact;
}

function directionsUrl(address) {
  const line = readText(address);
  if (!line || /doğrulanmadı/i.test(line)) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(line)}`;
}

function noteText(item) {
  return readText(item.note) || readText(item.capacityNote);
}

function localDorms() {
  return DORMS.map((dorm) => {
    const pin =
      Number.isFinite(dorm.latitude) && Number.isFinite(dorm.longitude)
        ? `https://maps.google.com/?q=${dorm.latitude},${dorm.longitude}`
        : '';
    return {
      id: dorm.id,
      name: dorm.name,
      type: LOCAL_TYPE[dorm.type] || readText(dorm.typeLabel),
      phone: readText(dorm.phoneDisplay),
      phoneTel: dialTarget(dorm.phoneTel),
      mapUrl: pin || directionsUrl(dorm.address),
      features: amenityList(dorm.amenities),
      note: readText(dorm.capacityNote) || readText(dorm.amenityNote),
      status: dorm.draft ? 'Taslak' : '',
    };
  });
}

const FALLBACK_DORMS = localDorms();

function listenDorms(onNext, onError) {
  return onSnapshot(
    collection(db, 'dormitories'),
    (snapshot) => {
      const items = snapshot.docs.map((item) => {
        const data = item.data();
        const phone = readText(data.phone);
        const mapUrl = safeHttp(data.mapUrl) || directionsUrl(data.address);
        return {
          id: item.id,
          name: readText(data.name),
          type: readText(data.type),
          phone,
          phoneTel: dialTarget(phone),
          mapUrl,
          features: amenityList(data.features),
          note: noteText(data),
          status: readText(data.status),
          createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onNext(items);
    },
    onError,
  );
}

/*
MİMARİ AÇIKLAMA
Uyarı kutusu listenin üstünde, süzgeçten önce durur. Öğrenci kartlara
inmeden kız KYK olmadığını okur. Kutu bir modal değildir. Sayfayla
birlikte kayar.

SAHA GERÇEKLİĞİ
Metin, bakanlık listesinde Nallıhan kız KYK kaydı olmamasına ve
yüksekokulun lojman duyurusuna dayanır. Özel pansiyon önerisi yazılmaz.
*/
function Callout() {
  const { colors, scaleFont } = useTheme();

  return (
    <View style={[styles.callout, { backgroundColor: colors.card, borderColor: colors.accent }]}>
      <Ionicons name="alert-circle" size={22} color={colors.accent} />
      <Text style={[styles.calloutText, { color: colors.textPrimary, fontSize: scaleFont(14) }]}>
        Önemli not: Nallıhan ilçesinde kız KYK yurdu bulunmamaktadır. Kız öğrenciler,
        yüksekokulun 32 kişilik kız öğrenci lojmanına öğrenci işleri üzerinden başvurur.
        Başvuru bu uygulamada toplanmaz.
      </Text>
    </View>
  );
}

function FilterChips({ selected, onSelect }) {
  const { colors, scaleFont } = useTheme();

  return (
    <View style={styles.chips}>
      {FILTERS.map((filter) => {
        const active = filter.id === selected;
        return (
          <Pressable
            key={filter.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(filter.id)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.accent : colors.card,
                borderColor: active ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={{
                color: active ? colors.primary : colors.textPrimary,
                fontSize: scaleFont(13),
                fontWeight: '700',
              }}
            >
              {filter.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function DormRecordCard({ dorm }) {
  const { colors, scaleFont } = useTheme();
  const phone = dorm.phoneTel;
  const mapUrl = dorm.mapUrl;
  const tags = dorm.features;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.name, { color: colors.textPrimary, fontSize: scaleFont(18) }]}>
        {dorm.name || 'Adsız kayıt'}
      </Text>
      <View style={styles.badges}>
        {dorm.type ? (
          <Text style={[styles.badge, { backgroundColor: colors.accent, color: colors.primary, fontSize: scaleFont(12) }]}>
            {dorm.type}
          </Text>
        ) : null}
        {dorm.status === 'Taslak' ? (
          <Text style={[styles.badge, styles.draft, { borderColor: colors.border, color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            Taslak
          </Text>
        ) : null}
      </View>
      {tags.length > 0 ? (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <Text
              key={tag}
              style={[styles.tag, { borderColor: colors.border, color: colors.textPrimary, fontSize: scaleFont(12) }]}
            >
              {tag}
            </Text>
          ))}
        </View>
      ) : null}
      {dorm.note ? (
        <Text style={[styles.note, { color: colors.textSecondary, fontSize: scaleFont(14) }]}>{dorm.note}</Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={phone ? 'Yurdu ara' : 'Telefon yok'}
          accessibilityState={{ disabled: !phone }}
          disabled={!phone}
          onPress={() => Linking.openURL(`tel:${phone}`)}
          style={[styles.action, styles.call, { borderColor: colors.border, opacity: phone ? 1 : 0.45 }]}
        >
          <Ionicons name="call-outline" size={18} color={colors.textPrimary} />
          <Text style={[styles.actionLabel, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>Ara</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mapUrl ? 'Yol tarifi al' : 'Harita linki yok'}
          accessibilityState={{ disabled: !mapUrl }}
          disabled={!mapUrl}
          onPress={() => Linking.openURL(mapUrl)}
          style={[styles.action, { backgroundColor: colors.primary, opacity: mapUrl ? 1 : 0.45 }]}
        >
          <Ionicons name="navigate-outline" size={18} color={colors.onPrimary} />
          <Text style={[styles.actionLabel, { color: colors.onPrimary, fontSize: scaleFont(13) }]}>Yol Tarifi</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function YurtlarScreen() {
  const { colors, scaleFont } = useTheme();
  const { data, isOffline } = useFirestoreWithCache('dormitories', listenDorms);
  const [filter, setFilter] = useState('all');
  const live = Array.isArray(data) ? data : [];
  const records = live.length > 0 ? live : FALLBACK_DORMS;
  const dorms = useMemo(
    () => (filter === 'all' ? records : records.filter((item) => item.type === filter)),
    [records, filter],
  );

  return (
    <ScreenFrame>
      <OfflineBanner visible={isOffline} />
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(28) }]}>
        Yurtlarımız
      </Text>
      <Callout />
      <FilterChips selected={filter} onSelect={setFilter} />
      {dorms.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
          Bu süzgeçte kayıt yok.
        </Text>
      ) : (
        dorms.map((dorm) => <DormRecordCard key={dorm.id} dorm={dorm} />)
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  title: {
    fontWeight: '700',
  },
  callout: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    maxWidth: '100%',
  },
  calloutText: {
    flex: 1,
    lineHeight: 21,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    lineHeight: 22,
  },
  card: {
    width: '100%',
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  name: {
    fontWeight: '700',
    lineHeight: 24,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontWeight: '700',
  },
  draft: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    lineHeight: 18,
  },
  note: {
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  action: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  call: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  actionLabel: {
    flexShrink: 1,
    fontWeight: '700',
  },
});
