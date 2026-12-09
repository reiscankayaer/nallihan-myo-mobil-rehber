/*
================================================================================
DOSYA: mobile/app/(tabs)/dorms.js
NE YAPAR?
  Yurtlarımız ana sekmesidir. Üstte başlık ve kız KYK yurdu durumuna dair
  bilgilendirme kutusunu, hemen altında tek satırda eşit bölmeli yurt türü
  seçici çubuğunu (FilterSegments) ve seçilen süzgece göre yurt/lojman
  kartlarını (DormCard) listeler.

VERİ AKIŞI:
  - DORM_FILTERS ve filterDorms() (dormsData.js) üzerinden seçilen türe göre
    bellekte anlık filtreleme yapılır; çevrimdışı ortamda da eksiksiz çalışır.
  - ScreenFrame bileşeni ortak güvenli alan (SafeAreaView) ve arka plandaki
    yarım şeffaf Ankara Üniversitesi logosunu (LogoWatermark) sağlar.

ÖNEMLİ BİLEŞENLER VE FONKSİYONLAR:
  - iconForFilter(filter): Filtre kimliğine göre MaterialCommunityIcons ikonu
    döner (Tümü: ızgara, Erkek/Özel: erkek yan profili, Kız: kız yan profili).
  - FilterSegments: Alt satıra sarkmayan, eşit genişlikli (flex: 1) ve eşit
    yükseklikli tek satır bölme çubuğu.
  - Callout: Kız KYK yurdu durumu ve kız öğrenci lojmanı başvuru notu.
================================================================================
*/

import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import ScreenFrame from '../../src/shared/components/ScreenFrame';
import ScalePressable from '../../src/shared/components/ScalePressable';
import DormCard from '../../src/features/dorms/DormCard';
import { DORM_FILTERS, filterDorms } from '../../src/features/dorms/dormsData';
import { useTheme } from '../../src/shared/context/ThemeContext';

// Filtre kimliğine veya etiketine göre MaterialCommunityIcons adını belirler
function iconForFilter(filter) {
  const key = `${filter.id || ''} ${filter.label || ''}`.toLocaleLowerCase('tr');
  if (key.includes('all') || key.includes('tüm') || key.includes('hepsi')) {
    return 'view-grid-outline';
  }
  if (key.includes('kız') || key.includes('lojman')) {
    return 'face-woman-profile';
  }
  if (key.includes('erkek') || key.includes('kyk') || key.includes('özel')) {
    return 'face-man-profile';
  }
  return 'face-man-profile';
}

function Callout() {
  const { colors, scaleFont } = useTheme();

  return (
    <View
      style={[
        styles.callout,
        { backgroundColor: colors.card, borderColor: colors.accent },
      ]}
    >
      <Ionicons name="alert-circle" size={22} color={colors.accent} />
      <Text style={[styles.calloutText, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
        Önemli not: Nallıhan ilçesinde kız KYK yurdu bulunmamaktadır. Kız öğrenciler,
        yüksekokulun 80 kişilik kız öğrenci lojmanına öğrenci işleri üzerinden başvurur.
        Başvuru bu uygulamada toplanmaz.
      </Text>
    </View>
  );
}

/*
  Tek satır eşit bölmeli (Segmented) filtre çubuğu.
  - 4 veya daha fazla seçenek varsa yatay boşluk ve punto hafifçe sıkıştırılır
    ki dar telefon ekranında (346px) ve Büyük yazı modunda taşma olmasın.
  - Seçili bölmenin iki yanındaki dikey ayırıcı çizgiler gizlenir.
*/
function FilterSegments({ selected, onSelect }) {
  const { colors, scaleFont } = useTheme();
  const isDense = DORM_FILTERS.length >= 4;
  const segmentHeight = Math.max(62, Math.round(scaleFont(isDense ? 66 : 64)));

  return (
    <View
      style={[
        styles.segmentBar,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {DORM_FILTERS.map((filter, index) => {
        const active = filter.id === selected;
        const showDivider =
          index > 0 && !active && DORM_FILTERS[index - 1]?.id !== selected;

        return (
          <View key={filter.id} style={styles.segmentSlot}>
            {showDivider ? (
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
            ) : null}

            <ScalePressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              haptic="selection"
              scaleTo={0.96}
              onPress={() => onSelect(filter.id)}
              style={[
                styles.segmentBtn,
                {
                  height: segmentHeight,
                  paddingHorizontal: isDense ? 4 : 6,
                  backgroundColor: active ? colors.accent : 'transparent',
                },
              ]}
            >
              <MaterialCommunityIcons
                name={iconForFilter(filter)}
                size={isDense ? 20 : 22}
                color={active ? '#0B1633' : colors.accent}
              />
              <Text
                numberOfLines={2}
                style={[
                  styles.segmentLabel,
                  {
                    color: active ? '#0B1633' : colors.textPrimary,
                    fontSize: scaleFont(isDense ? 10.5 : 11.5),
                    lineHeight: scaleFont(isDense ? 13 : 14),
                  },
                ]}
              >
                {filter.label}
              </Text>
            </ScalePressable>
          </View>
        );
      })}
    </View>
  );
}

export default function YurtlarScreen() {
  const { colors, scaleFont } = useTheme();
  const [filter, setFilter] = useState('all');
  const dorms = useMemo(() => filterDorms(filter), [filter]);

  return (
    <ScreenFrame>
      <View style={styles.headerRow}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(26) }]}
        >
          Yurtlarımız
        </Text>
        <View style={[styles.countPill, { backgroundColor: colors.accentSoft }]}>
          <Text style={[styles.countText, { color: colors.accent, fontSize: scaleFont(12) }]}>
            {dorms.length} Kayıt
          </Text>
        </View>
      </View>

      <Callout />

      {/* Tek satırda eşit bölmeli yurt türü seçici */}
      <FilterSegments selected={filter} onSelect={setFilter} />

      {dorms.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
          Bu süzgeçte kayıt yok.
        </Text>
      ) : (
        dorms.map((dorm) => <DormCard key={dorm.id} dorm={dorm} />)
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontWeight: '800',
  },
  countPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: {
    fontWeight: '700',
  },
  callout: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  calloutText: {
    flex: 1,
    lineHeight: 20,
  },
  segmentBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 4,
  },
  segmentSlot: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  divider: {
    width: 1,
    height: '58%',
    opacity: 0.7,
  },
  segmentBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  segmentLabel: {
    fontWeight: '800',
    textAlign: 'center',
  },
  empty: {
    lineHeight: 22,
  },
});
