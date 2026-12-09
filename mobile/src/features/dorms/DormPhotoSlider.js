/*
MİMARİ AÇIKLAMA
Yurt kartının üstü bir fotoğraf şerididir. Öğrenci parmağıyla sağa sola
geçer. Sayaç, kaçıncı karede olduğunu söyler. Şerit otomatik kaymaz.
Yurt fotoğrafı kampüs karşılama panosu değildir. Öğrenci kareyi kendi seçer.

SAHA GERÇEKLİĞİ
Adresler yer tutucudur. Sayaç "1 / 3" der. Sol alttaki yazı, karenin bu
binanın fotoğrafı olmadığını söyler. Gerçek cephe gelince veri dosyasındaki
url değişir. Bu bileşen adresi kendisi seçmez.

DONANIM ENTEGRASYONU
Kaydırma, parmağın yatay hareketidir. Kamera açılmaz, galeriye yazılmaz.
Genişlik önce kartın onLayout ölçüsüdür. Ölçüm gelene kadar pencere
genişliğinden yan pay düşülür. Böylece ilk kare bir piksel genişliğinde
kalmaz.
*/

/*
MİMARİ AÇIKLAMA
Sayaç, piksel kaymasına değil oturmuş sayfaya bakar. Yarım kaydırma
bir sonraki kareyi seçmez. Yuvarlama, sayfanın çoğuna geçilince olur.

SAHA GERÇEKLİĞİ
Fonksiyon fotoğrafın gerçek binaya ait olup olmadığına bakmaz. Yalnızca
kaçıncı yer tutucunun ekranda olduğunu hesaplar.

DONANIM ENTEGRASYONU
offset, kaydırıcının contentOffset.x değeridir. Genişlik sıfırken,
ölçüm gelmeden, indeks 0 kalır. Böylece ilk karede bölme hatası olmaz.
*/
import { useRef, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

const FRAME_HEIGHT = 200;

function indexFromOffset(offset, width, count) {
  if (!width || count < 1) {
    return 0;
  }
  const raw = Math.round(offset / width);
  return Math.max(0, Math.min(count - 1, raw));
}

export default function DormPhotoSlider({ photos = [] }) {
  const { width: windowWidth } = useWindowDimensions();
  const scrollRef = useRef(null);
  const [measured, setMeasured] = useState(0);
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const slideWidth = measured || Math.max(windowWidth - 34, 280);

  const goTo = (nextIndex) => {
    const clamped = (nextIndex + count) % count;
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * slideWidth, animated: true });
  };

  return (
    <View
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        if (next > 0 && next !== measured) {
          setMeasured(next);
        }
      }}
      style={styles.frame}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={slideWidth}
        disableIntervalMomentum
        onMomentumScrollEnd={(event) => {
          setIndex(
            indexFromOffset(
              event.nativeEvent.contentOffset.x,
              slideWidth,
              count,
            ),
          );
        }}
      >
        {photos.map((photo, i) => (
          <View
            key={photo.id || i}
            style={{ width: slideWidth, height: FRAME_HEIGHT }}
          >
            <Image
              source={photo.source ?? { uri: photo.url }}
              accessibilityLabel={`Yurt fotoğrafı ${i + 1}`}
              resizeMode="cover"
              style={styles.photo}
            />
          </View>
        ))}
      </ScrollView>

      {count > 1 ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Önceki fotoğraf"
            onPress={() => goTo(index - 1)}
            style={[styles.navBtn, styles.navLeft]}
          >
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sonraki fotoğraf"
            onPress={() => goTo(index + 1)}
            style={[styles.navBtn, styles.navRight]}
          >
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </Pressable>
          <View style={styles.counter} pointerEvents="none">
            <Text style={styles.counterText}>{`${index + 1} / ${count}`}</Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    height: FRAME_HEIGHT,
    backgroundColor: "#0E1629",
    position: "relative",
  },
  photo: {
    width: "100%",
    height: "100%",
    backgroundColor: "#0E1629",
  },
  navBtn: {
    position: "absolute",
    top: "50%",
    marginTop: -17,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(15, 23, 42, 0.58)",
    borderWidth: 1,
    borderColor: "rgba(192, 160, 88, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  navLeft: {
    left: 10,
  },
  navRight: {
    right: 10,
  },
  counter: {
    position: "absolute",
    right: 10,
    bottom: 10,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(192, 160, 88, 0.5)",
    minWidth: 44,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: "center",
  },
  counterText: {
    color: "#F3E5B8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
});
