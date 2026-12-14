/*
================================================================================
DOSYA: mobile/app/(tabs)/city.js
NE YAPAR?
  Şehrimiz ana sekmesidir. En üstte Nallıhan fotoğraf şeridi (CityHeroSlider),
  hemen altında tek satırda 3 eşit bölmeli kategori çubuğu (Ulaşım & Otogar,
  Sosyal Yaşam & Spor, Gezilecek Yerler), ortada seçili kategoriye ait mekan
  kartları ve en altta 360° Sanal Tur bilgilendirme kartı yer alır.

VERİ AKIŞI:
  - CITY_CATEGORIES, CITY_SLIDES ve filterCityPlaces() (cityData.js) üzerinden
    tamamen çevrimdışı çalışabilir.
  - Ulaşım bölmesi seçiliyken üstte çıkan TransportDoor kartı, canlı EGO 677
    ve ÖTA 577-3 saat/ücret ekranına (/ulasim) geçiş yapar.

ÖNEMLİ BİLEŞENLER:
  - CategorySegments: Fotoğrafın hemen altında 3 eşit genişlikli (flex: 1) ve
    eşit yükseklikli ikonlu bölme çubuğu; dar ekranda alt satıra sarkmaz.
  - TransportDoor: /ulasim detay ekranına yönlendiren canlı otobüs kapısı.
  - iconForCategory(category): Ulaşım için otobüs, Sosyal Yaşam için insan grubu,
    Gezilecek Yerler için dağ (image-filter-hdr) ikonunu döner.
================================================================================
*/

import { useMemo, useState } from 'react';
import {Alert, Platform, StyleSheet, Text, View, ScrollView} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import ScreenFrame from '../../src/shared/components/ScreenFrame';
import ScalePressable from '../../src/shared/components/ScalePressable';
import CityHeroSlider from '../../src/features/city/CityHeroSlider';
import { useFirestoreCitySlides } from '../../src/features/city/useFirestoreCitySlides';
import CityPlaceCard from '../../src/features/city/CityPlaceCard';
import TourismPlaceCard from '../../src/features/city/TourismPlaceCard';
import TransportRouteCard from '../../src/features/city/TransportRouteCard';
import { TRANSPORT_CITIES, useFirestoreTransportRoutes } from '../../src/features/city/useFirestoreTransport';
import { TOURISM_FILTERS, useFirestoreCityPlaces } from '../../src/features/city/useFirestorePlaces';
import {
  CITY_CATEGORIES,
  filterCityPlaces,
} from '../../src/features/city/cityData';
import { useTheme } from '../../src/shared/context/ThemeContext';

// Kategori kimliğine göre MaterialCommunityIcons adını belirler
function iconForCategory(category) {
  const key = `${category.id || ''} ${category.label || ''}`.toLocaleLowerCase('tr');
  if (key.includes('transport') || key.includes('ulaş') || key.includes('otogar')) {
    return 'bus';
  }
  if (key.includes('social') || key.includes('sosyal') || key.includes('spor')) {
    return 'account-group';
  }
  return 'image-filter-hdr';
}

function TransportDoor() {
  const router = useRouter();
  const { colors, scaleFont } = useTheme();

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel="EGO ve ÖTA fiyatlarını aç"
      onPress={() => router.push('/ulasim')}
      style={[styles.door, { backgroundColor: colors.card, borderColor: colors.accent }]}
    >
      <View style={styles.doorIconWrap}>
        <Ionicons name="bus" size={20} color="#DFC070" />
      </View>
      <View style={styles.doorText}>
        <Text style={[styles.doorTitle, { color: colors.textPrimary, fontSize: scaleFont(15) }]}>
          EGO 677 ve ÖTA 577-3
        </Text>
        <Text style={[styles.doorLead, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
          Canlı sıradaki sefer, ücret ve kalkış saatleri
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.accent} />
    </ScalePressable>
  );
}

function showTourMessage(onWeb) {
  if (Platform.OS === 'web') {
    onWeb();
    return;
  }
  Alert.alert('360° Sanal Tur', 'Kampüs ve çarşı sanal tur modülü hazırlanıyor.');
}

/*
  Fotoğraf şeridinin hemen altında duran 3 eşit bölmeli (Segmented) çubuk.
  Her bölme flex: 1 ile eşit genişlik, dinamik segmentHeight ile eşit yükseklik
  alır; böylece metin 1 veya 2 satır olsa da bölmeler hizalı kalır.
*/
function CategorySegments({ selected, onSelect }) {
  const { colors, scaleFont } = useTheme();
  const segmentHeight = Math.max(64, Math.round(scaleFont(68)));

  return (
    <View
      style={[
        styles.segmentBar,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {CITY_CATEGORIES.map((category, index) => {
        const active = category.id === selected;
        const showDivider =
          index > 0 && !active && CITY_CATEGORIES[index - 1]?.id !== selected;

        return (
          <View key={category.id} style={styles.segmentSlot}>
            {showDivider ? (
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
            ) : null}

            <ScalePressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              haptic="selection"
              scaleTo={0.96}
              onPress={() => onSelect(category.id)}
              style={[
                styles.segmentBtn,
                {
                  height: segmentHeight,
                  backgroundColor: active ? colors.accent : 'transparent',
                },
              ]}
            >
              <MaterialCommunityIcons
                name={iconForCategory(category)}
                size={22}
                color={active ? '#0B1633' : colors.accent}
              />
              <Text
                numberOfLines={2}
                style={[
                  styles.segmentLabel,
                  {
                    color: active ? '#0B1633' : colors.textPrimary,
                    fontSize: scaleFont(11),
                    lineHeight: scaleFont(14),
                  },
                ]}
              >
                {category.label}
              </Text>
            </ScalePressable>
          </View>
        );
      })}
    </View>
  );
}

export default function SehirScreen() {
  const { colors, scaleFont } = useTheme();
  const [category, setCategory] = useState('transport');
  const heroSlides = useFirestoreCitySlides();
  const [tourNote, setTourNote] = useState(false);
  const [tourismFilter, setTourismFilter] = useState('all');
  const [transportCity, setTransportCity] = useState('all');
  const remoteTransportRoutes = useFirestoreTransportRoutes();
  const filteredTransportRoutes = useMemo(() => {
    if (transportCity === 'all') return remoteTransportRoutes;
    return remoteTransportRoutes.filter((r) => r.cityKey === transportCity);
  }, [remoteTransportRoutes, transportCity]);
  const remotePlaces = useFirestoreCityPlaces();
  const places = useMemo(() => {
    if (category === 'tourism') {
      if (tourismFilter === 'all') return remotePlaces;
      return remotePlaces.filter((item) => item.categoryKey === tourismFilter);
    }
    return filterCityPlaces(category);
  }, [category, remotePlaces, tourismFilter]);

  return (
    <ScreenFrame>
      {/* 1) Nallıhan Fotoğraf Şeridi */}
      <CityHeroSlider slides={heroSlides} />
      <LinearGradient
        colors={['#3B2212', '#8C5930', '#C48D4F', '#8C5930', '#3B2212']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ height: 4, borderRadius: 2, marginTop: -4, marginBottom: 10 }}
      />

      {/* 2) Fotoğrafın Hemen Altında 3 Eşit Bölmeli Kategori Çubuğu */}
      <CategorySegments selected={category} onSelect={setCategory} />

      {/* 3) Seçili Kategori İçeriği */}
      {category === 'transport' ? <TransportDoor /> : null}

      {category === 'tourism' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
        >
          {TOURISM_FILTERS.map((f) => {
            const active = tourismFilter === f.id;
            return (
              <ScalePressable
                key={f.id}
                onPress={() => setTourismFilter(f.id)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  backgroundColor: active ? '#4A2C19' : 'rgba(42, 26, 16, 0.45)',
                  borderColor: active ? '#DFC070' : 'rgba(205, 162, 92, 0.35)',
                }}
              >
                <Text
                  style={{
                    color: active ? '#FDF6E9' : '#D4C2AE',
                    fontSize: scaleFont(12.5),
                    fontWeight: active ? '700' : '600',
                  }}
                >
                  {f.label}
                </Text>
              </ScalePressable>
            );
          })}
        </ScrollView>
      ) : null}

      {category === 'transport' ? (
        <View style={{ gap: 10 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
          >
            {TRANSPORT_CITIES.map((c) => {
              const active = transportCity === c.id;
              return (
                <ScalePressable
                  key={c.id}
                  onPress={() => setTransportCity(c.id)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                    borderWidth: 1,
                    backgroundColor: active ? '#4A2C19' : 'rgba(42, 26, 16, 0.45)',
                    borderColor: active ? '#DFC070' : 'rgba(205, 162, 92, 0.35)',
                  }}
                >
                  <Text
                    style={{
                      color: active ? '#FDF6E9' : '#D4C2AE',
                      fontSize: scaleFont(12.5),
                      fontWeight: active ? '700' : '600',
                    }}
                  >
                    {c.label}
                  </Text>
                </ScalePressable>
              );
            })}
          </ScrollView>

          {transportCity !== 'all' && transportCity !== 'ankara' ? (
            <View
              style={{
                borderRadius: 10,
                borderWidth: 1,
                borderColor: 'rgba(223, 192, 112, 0.32)',
                backgroundColor: 'rgba(74, 44, 25, 0.35)',
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: '#E8D5BA', fontSize: scaleFont(12) }}>
                Bu hatta EGO otobüsü bulunmaz; yalnızca özel seyahat firmaları hizmet verir.
              </Text>
            </View>
          ) : null}

          {filteredTransportRoutes.map((route) => (
            <TransportRouteCard key={route.id} route={route} />
          ))}
        </View>
      ) : places.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary, fontSize: scaleFont(15) }]}>
          Bu filtrede kayıt bulunamadı.
        </Text>
      ) : category === 'tourism' ? (
        places.map((place) => <TourismPlaceCard key={place.id} place={place} />)
      ) : (
        places.map((place) => <CityPlaceCard key={place.id} place={place} />)
      )}

      {/* 4) Alt Bölümde 360° Sanal Tur (Yakında) Kartı */}
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel="Kampüs ve çarşı 360 derece sanal tur, yakında"
        onPress={() => showTourMessage(() => setTourNote((v) => !v))}
        scaleTo={0.98}
        style={styles.tourWrap}
      >
        <LinearGradient
          colors={['#0E1C3D', '#162C5B', '#1E3A73']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tour}
        >
          <View style={styles.tourIconBox}>
            <Ionicons name="scan-outline" size={24} color="#DFC070" />
          </View>
          <View style={styles.tourText}>
            <Text style={styles.tourEyebrow}>YAKINDA</Text>
            <Text style={[styles.tourTitle, { fontSize: scaleFont(15) }]}>
              Kampüs & Çarşı 360° Sanal Tur
            </Text>
            <Text style={[styles.tourLead, { fontSize: scaleFont(12) }]}>
              360° çekimler tamamlandığında buradan gezilebilecek.
            </Text>
          </View>
        </LinearGradient>
      </ScalePressable>

      {tourNote ? (
        <View
          style={[
            styles.tourNoteBox,
            { backgroundColor: colors.card, borderColor: colors.accent },
          ]}
        >
          <Ionicons name="information-circle-outline" size={16} color={colors.accent} />
          <Text style={[styles.tourNote, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
            Sanal tur modülü hazırlanıyor.
          </Text>
        </View>
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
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
    paddingHorizontal: 6,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  segmentLabel: {
    fontWeight: '800',
    textAlign: 'center',
  },
  door: {
    width: '100%',
    minHeight: 66,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  doorIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#12234A',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doorText: {
    flex: 1,
    gap: 2,
  },
  doorTitle: {
    fontWeight: '800',
  },
  doorLead: {
    lineHeight: 17,
  },
  tourWrap: {
    width: '100%',
  },
  tour: {
    minHeight: 76,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(223, 192, 112, 0.5)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tourIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(223, 192, 112, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(223, 192, 112, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tourText: {
    flex: 1,
    gap: 2,
  },
  tourEyebrow: {
    color: '#DFC070',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  tourTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  tourLead: {
    color: 'rgba(248, 250, 252, 0.82)',
    lineHeight: 17,
  },
  tourNoteBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tourNote: {
    fontWeight: '700',
  },
  empty: {
    lineHeight: 22,
  },
});
