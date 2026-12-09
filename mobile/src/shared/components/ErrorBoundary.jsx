/*
================================================================================
DOSYA: mobile/src/shared/components/ErrorBoundary.jsx
NE YAPAR?
  Uygulamanın herhangi bir ekranında beklenmeyen bir JavaScript/render hatası
  oluştuğunda uygulamanın bembeyaz ekrana düşüp çökmesini engeller. Yerine
  kurumsal lacivert-altın tasarımlı "Bir Sorun Oluştu / Tekrar Dene" ekranı
  gösterir.

VERİ AKIŞI:
  - React'ın resmi hata yakalama yaşam döngüsü olan getDerivedStateFromError
    ve componentDidCatch metotlarını kullanır (bu metotlar yalnızca sınıf
    bileşenlerinde çalıştığı için class Component yazılmıştır).
  - Kullanıcı "Tekrar Dene" butonuna bastığında hasError durumu sıfırlanır ve
    alt bileşenler yeniden çizilir.

ÖNEMLİ METOTLAR:
  - getDerivedStateFromError(error): Hata yakalandığı an state'i günceller.
  - handleReset(): Hata bayrağını temizleyip ekranı kurtarmayı dener.
================================================================================
*/

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  // Alt ağaçta bir render hatası fırlatıldığında React bu metodu çağırır
  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message) : 'Beklenmeyen bir hata oluştu.',
    };
  }

  componentDidCatch(error) {
    // Geliştirme aşamasında konsolda hatayı görebilmek için loglanır
    if (__DEV__) {
      console.error('[ErrorBoundary]', error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.screen}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark-outline" size={32} color="#DFC070" />
          </View>
          <Text style={styles.title}>Beklenmeyen Bir Hata Oluştu</Text>
          <Text style={styles.desc}>
            Ekran geçici bir hata nedeniyle durduruldu. Verileriniz güvende,
            aşağıdaki düğmeyle ekranı yeniden yükleyebilirsiniz.
          </Text>
          {__DEV__ && this.state.errorMessage ? (
            <Text style={styles.devDetail} numberOfLines={3}>
              {this.state.errorMessage}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={this.handleReset}
            style={styles.button}
          >
            <Ionicons name="refresh" size={17} color="#0B1633" />
            <Text style={styles.buttonText}>Ekranı Yenile</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B1633',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#12234A',
    borderWidth: 1.5,
    borderColor: '#C0A058',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(223, 192, 112, 0.14)',
    borderWidth: 1.5,
    borderColor: '#C0A058',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  desc: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  devDetail: {
    color: '#FCA5A5',
    fontSize: 12,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    width: '100%',
  },
  button: {
    marginTop: 6,
    backgroundColor: '#DFC070',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#0B1633',
    fontSize: 14,
    fontWeight: '800',
  },
});
