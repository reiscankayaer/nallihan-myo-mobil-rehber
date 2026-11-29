/*
MİMARİ AÇIKLAMA
AppLogo, açılış ekranının ortasındaki kurumsal işarettir. assets
klasöründe okul logosu yoktur. icon.png ve splash-icon.png Expo
şablonudur, arma olarak kullanılmaz. logo.png gelince bu bileşen
onu basar. Dosya yokken lacivert kalkan ve altın çerçeve çizilir.
İçinde NMYO ve Nallıhan MYO yazar. Harici bir çizim kütüphanesi
gerekmez.

NASIL ÇALIŞIR?
Boyut, çağıranın verdiği size değeridir. Kalkan, üstü düz altı
yuvarlak bir kutudur. Çerçeve altındır. Yazılar kutunun içinde
ortalanır. logo.png repoda yoktur. Olmayan dosya pakete
bağlanmaz. Dosya gelince arma aynı ölçüde görsele döner.
*/
import { StyleSheet, Text, View } from 'react-native';

const NAVY = '#12234A';
const GOLD = '#C0A058';
const INK = '#F8FAFC';

export default function AppLogo({ size = 132 }) {
  const width = size;
  const height = Math.round(size * 1.12);

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Nallıhan MYO amblemi"
      style={[
        styles.shield,
        {
          width,
          height,
          borderTopLeftRadius: Math.round(size * 0.14),
          borderTopRightRadius: Math.round(size * 0.14),
          borderBottomLeftRadius: Math.round(size * 0.48),
          borderBottomRightRadius: Math.round(size * 0.48),
        },
      ]}
    >
      <View
        style={[
          styles.inner,
          {
            borderTopLeftRadius: Math.round(size * 0.1),
            borderTopRightRadius: Math.round(size * 0.1),
            borderBottomLeftRadius: Math.round(size * 0.44),
            borderBottomRightRadius: Math.round(size * 0.44),
          },
        ]}
      >
        <Text style={[styles.mark, { fontSize: Math.round(size * 0.22) }]}>NMYO</Text>
        <View style={styles.rule} />
        <Text style={[styles.school, { fontSize: Math.max(10, Math.round(size * 0.09)) }]}>Nallıhan MYO</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shield: {
    backgroundColor: GOLD,
    padding: 4,
  },
  inner: {
    flex: 1,
    backgroundColor: NAVY,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  mark: {
    color: GOLD,
    fontWeight: '800',
    letterSpacing: 1,
  },
  rule: {
    width: 36,
    height: 2,
    backgroundColor: GOLD,
  },
  school: {
    color: INK,
    fontWeight: '700',
  },
});
