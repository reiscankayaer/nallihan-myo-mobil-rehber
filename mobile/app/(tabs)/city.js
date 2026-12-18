/*
================================================================================
DOSYA: mobile/app/(tabs)/city.js
NE YAPAR?
  Şehrimiz ana sekmesidir. En üstte Nallıhan fotoğraf şeridi (CityHeroSlider),
  altında "Şehrimiz" başlığı ve yana kayan hap sekmeler (Ulaşım & Otogar,
  Sosyal Yaşam & Spor, Gezilecek Yerler), ortada seçili kategoriye ait mekan
  kartları yer alır. Renkler Ankara Üniversitesi lacivert/altın paletinden
  ve tema (useTheme) değerlerinden gelir; açık ve koyu modda okunur.

VERİ AKIŞI:
  - CITY_CATEGORIES, CITY_SLIDES ve filterCityPlaces() (cityData.js) üzerinden
    tamamen çevrimdışı çalışabilir.
  - Ulaşım bölmesi seçiliyken üstte çıkan TransportDoor kartı, canlı EGO 677
    ve ÖTA 577-3 saat/ücret ekranına (/ulasim) geçiş yapar.

ÖNEMLİ BİLEŞENLER:
  - PillTabs: Duyurular sekmeleriyle aynı sade hap sekmeler; kategori, gezi
    filtresi ve ulaşım şehri seçiminde kullanılır.
  - TransportDoor: /ulasim detay ekranına yönlendiren canlı otobüs kapısı.
  - iconForCategory(category): Ulaşım için otobüs, Sosyal Yaşam için insan grubu,
    Gezilecek Yerler için dağ (image-filter-hdr) ikonunu döner.
================================================================================
*/

import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScreenFrame from '../../src/shared/components/ScreenFrame';
import ScalePressable from '../../src/shared/components/ScalePressable';
import PillTabs from '../../src/shared/components/PillTabs';
import CityHeroSlider from '../../src/features/city/CityHeroSlider';
import { useFirestoreCitySlides } from '../../src/features/city/useFirestoreCitySlides';
import PlaceEntry from '../../src/features/city/PlaceEntry';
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
      style={[styles.door, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={[styles.doorIconWrap, { backgroundColor: colors.chip }]}>
        <Ionicons name="bus-outline" size={20} color={colors.navy} />
      </View>
      <View style={styles.doorText}>
        <Text style={[styles.doorTitle, { color: colors.navy, fontSize: scaleFont(15) }]}>
          EGO 677 ve ÖTA 577-3
        </Text>
        <Text style={[styles.doorLead, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
          Canlı sıradaki sefer, ücret ve kalkış saatleri
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.navy} />
    </ScalePressable>
  );
}

// Sekmelerde kısa etiket: üç kategori de dar ekranda tek bakışta görünür
function shortLabel(category) {
  const icon = iconForCategory(category);
  if (icon === 'bus') return 'Ulaşım';
  if (icon === 'account-group') return 'Sosyal & Spor';
  return 'Gezilecek Yerler';
}

const CATEGORY_TABS = CITY_CATEGORIES.map((c) => ({ id: c.id, label: shortLabel(c) }));

export default function SehirScreen() {
  const { colors, scaleFont } = useTheme();
  const [category, setCategory] = useState('transport');
  const heroSlides = useFirestoreCitySlides();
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

      {/* 2) Başlık + yana kayan kategori sekmeleri */}
      <View>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.navy, fontSize: scaleFont(24) }]}>
          Şehrimiz
        </Text>
        <View style={[styles.titleLine, { backgroundColor: colors.divider }]} />
      </View>
      <PillTabs items={CATEGORY_TABS} active={category} onChange={setCategory} underline />

      {/* 3) Seçili Kategori İçeriği */}
      {category === 'transport' ? <TransportDoor /> : null}

      {category === 'tourism' ? (
        <PillTabs items={TOURISM_FILTERS} active={tourismFilter} onChange={setTourismFilter} size="sm" />
      ) : null}

      {category === 'transport' ? (
        <View style={{ gap: 10 }}>
          <PillTabs items={TRANSPORT_CITIES} active={transportCity} onChange={setTransportCity} size="sm" />

          {transportCity !== 'all' && transportCity !== 'ankara' ? (
            <View
              style={[
                styles.infoBox,
                { borderColor: colors.border, backgroundColor: colors.card },
              ]}
            >
              <Ionicons name="information-circle-outline" size={16} color={colors.navy} />
              <Text style={[styles.infoText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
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
      ) : (
        places.map((place, i) => (
          <View key={place.id} style={styles.entry}>
            {i > 0 ? <View style={[styles.entryRule, { backgroundColor: colors.divider }]} /> : null}
            <PlaceEntry place={place} variant={category === 'tourism' ? 'tourism' : 'social'} />
          </View>
        ))
      )}

    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '800' },
  titleLine: { height: 1, marginTop: 10 },
  door: {
    width: '100%',
    minHeight: 66,
    borderWidth: 1,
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
  infoBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    flex: 1,
    lineHeight: 17,
  },
  entry: { gap: 22 },
  entryRule: { height: 1, marginTop: 8 },
  empty: {
    lineHeight: 22,
  },
});
