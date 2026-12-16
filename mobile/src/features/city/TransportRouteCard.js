/*
================================================================================
DOSYA: mobile/src/features/city/TransportRouteCard.js
NE YAPAR?
  Şehrimiz > Ulaşım bölümünde bir otobüs hattını (EGO veya seyahat firması)
  gösteren karttır. Üstte ince altın çizgi, hat türü ve güzergâh, hafta içi /
  hafta sonu seçici, kalkış ve dönüş saatleri, ücret, not, telefonlar ve
  orijinal tarife afişi düğmesi bulunur. Renkler tema (useTheme) ve Ankara
  Üniversitesi lacivert/altın paletinden gelir; açık ve koyu modda okunur.

ÖNEMLİ FONKSİYONLAR:
  - parseScheduleGroups(value): Panelden gelen saat metnini etiketli gruplara
    ayırır ("Etiket: 07:00, 09:30 (Beypazarı 10:15)").
  - ScheduleBlock: Saatleri balon yerine düz, eşit genişlikli rakamlarla ve
    aralarında orta nokta (·) olacak şekilde yazar; bugünün seçili dönemine ait
    sıradaki sefer yalnızca kalın yazı ve vurgu rengiyle öne çıkar.
  - nextIndex(times): Şu anki saatten sonraki ilk seferin sırasını bulur.
  - isImageSource: Afiş yalnızca güvenli bir görsel kaynağıysa gösterilir.
================================================================================
*/

import { useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';
import { isImageSource } from '../../shared/utils/safeUrl';

const TIME_RE = /\b(?:[01]?\d|2[0-3])[:.][0-5]\d\b/;

function parsePhones(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/(?:0?5\d{2}|0?\d{3})[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/);
      if (!match) return null;
      const digits = match[0].replace(/\D/g, '');
      const tel = digits.length === 10 ? `0${digits}` : digits;
      return { label: part, tel };
    })
    .filter(Boolean);
}

function normalizeTimes(text) {
  return text.replace(/\b([01]?\d|2[0-3])\.([0-5]\d)\b/g, '$1:$2').trim();
}

function parseScheduleGroups(value) {
  if (!value || typeof value !== 'string') return [];
  const trimmed = value.trim();
  if (!trimmed) return [];

  const segments = trimmed
    .split(/\s*\|\s*|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return segments.map((seg) => {
    if (!TIME_RE.test(seg)) {
      return { label: '', chips: [], subChips: [], plainText: seg };
    }

    let label = '';
    let rest = seg;

    const labelMatch = seg.match(/^([^\d:][^:]{1,38}):\s*(.+)$/);
    if (labelMatch && TIME_RE.test(labelMatch[2])) {
      label = labelMatch[1].trim();
      rest = labelMatch[2].trim();
    }

    let mainPart = rest;
    let subChips = [];
    const parenMatch = rest.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
    if (parenMatch && TIME_RE.test(parenMatch[2])) {
      mainPart = parenMatch[1].trim();
      subChips = parenMatch[2]
        .split(/\s*[,;/]\s*/)
        .map(normalizeTimes)
        .filter(Boolean);
    }

    const chips = mainPart
      .split(/\s*[,;/]\s*/)
      .map(normalizeTimes)
      .filter(Boolean);

    return { label, chips, subChips, plainText: '' };
  });
}

function returnDirectionTitle(route, isEgo) {
  if (route.cityKey === 'ankara' && isEgo) return 'Ulus’tan Dönüş';
  if (route.cityKey === 'eskisehir') return 'Eskişehir’den Dönüş';
  return `${route.cityLabel || 'Karşı'}’dan Dönüş`;
}

// "07:30" / "7.30 Ekspres" gibi bir metindeki ilk saati dakikaya çevirir
function toMinutes(text) {
  const match = String(text).match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

// Şu anki saatten sonraki (veya şu anki) ilk seferin sırasını döner; yoksa -1
function nextIndex(times) {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return times.findIndex((t) => {
    const m = toMinutes(t);
    return m !== null && m >= nowMinutes;
  });
}

function ScheduleBlock({ title, value, highlightNext, ink, colors, scaleFont }) {
  const groups = parseScheduleGroups(value);
  if (!groups.length) return null;

  return (
    <View style={[styles.scheduleBlock, { borderTopColor: colors.border }]}>
      <Text style={[styles.scheduleTitle, { color: colors.textSecondary, fontSize: scaleFont(11.5) }]}>
        {title}
      </Text>

      {groups.map((group, gIdx) => {
        const next = highlightNext ? nextIndex(group.chips) : -1;
        return (
          <View key={`${group.label}-${gIdx}`} style={styles.groupRow}>
            {group.label ? (
              <Text style={[styles.groupLabel, { color: ink, fontSize: scaleFont(12) }]}>
                {group.label}
              </Text>
            ) : null}

            {group.chips.length > 0 ? (
              <Text style={[styles.times, { color: colors.textPrimary, fontSize: scaleFont(15), lineHeight: scaleFont(23) }]}>
                {group.chips.map((t, i) => (
                  <Text key={`${t}-${i}`}>
                    {i > 0 ? <Text style={{ color: colors.textSecondary }}>{'  ·  '}</Text> : null}
                    <Text
                      style={
                        i === next
                          ? { color: ink, fontWeight: '800' }
                          : null
                      }
                    >
                      {t}
                    </Text>
                  </Text>
                ))}
              </Text>
            ) : (
              <Text style={[styles.plainSchedule, { color: colors.textSecondary, fontSize: scaleFont(13) }]}>
                {group.plainText}
              </Text>
            )}

            {group.subChips.length > 0 ? (
              <Text style={[styles.subTimes, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
                {group.subChips.join('  ·  ')}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export default function TransportRouteCard({ route }) {
  const { colors, isDark, scaleFont } = useTheme();
  const [period, setPeriod] = useState('weekday');
  const [posterOpen, setPosterOpen] = useState(false);

  const isEgo = route.cityKey === 'ankara' && route.serviceType === 'ego';
  const hasWeekend = Boolean(route.weekendFromNallihan || route.weekendToNallihan);
  const phoneItems = parsePhones(route.phones);
  // Afiş yalnızca http(s) veya data:image/ ise gösterilir; aksi hâlde "afiş yok" sayılır
  const posterImage = isImageSource(route.posterImage) ? route.posterImage.trim() : '';

  // Vurgu yazı/ikon rengi: açık modda lacivert, koyu modda altın
  const ink = isDark ? colors.accent : '#0B2A5B';
  const segActiveBg = isDark ? colors.accent : '#12234A';
  const segActiveFg = isDark ? '#0B1633' : '#F8FAFC';

  const activeFrom = period === 'weekend' ? route.weekendFromNallihan : route.weekdayFromNallihan;
  const activeTo = period === 'weekend' ? route.weekendToNallihan : route.weekdayToNallihan;

  // Sıradaki sefer yalnızca seçili dönem bugüne denk geliyorsa vurgulanır
  const day = new Date().getDay();
  const todayIsWeekend = day === 0 || day === 6;
  const highlightNext = hasWeekend ? (period === 'weekend') === todayIsWeekend : true;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.goldLine, { backgroundColor: colors.accent }]} />

      <View style={styles.body}>
        <View style={styles.headRow}>
          <View style={styles.typeRow}>
            <Ionicons name={isEgo ? 'bus' : 'bus-outline'} size={13} color={ink} />
            <Text style={[styles.typeText, { color: ink, fontSize: scaleFont(11) }]}>
              {isEgo ? 'EGO Belediye' : 'Seyahat Firması'}
            </Text>
          </View>
          <Text style={[styles.cityText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
            Nallıhan ↔ {route.cityLabel}
          </Text>
        </View>

        <Text style={[styles.title, { color: colors.textPrimary, fontSize: scaleFont(17.5) }]}>
          {route.companyName}
        </Text>

        {route.activeDays ? (
          <View style={styles.metaLine}>
            <Ionicons name="calendar-outline" size={14} color={ink} />
            <Text style={[styles.metaText, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
              {route.activeDays}
            </Text>
          </View>
        ) : null}

        {route.routeSummary ? (
          <View style={styles.metaLine}>
            <Ionicons name="git-branch-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary, fontSize: scaleFont(12) }]}>
              {route.routeSummary}
            </Text>
          </View>
        ) : null}

        {hasWeekend ? (
          <View style={[styles.periodRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {[
              { id: 'weekday', label: 'Hafta İçi' },
              { id: 'weekend', label: 'Hafta Sonu' },
            ].map((opt) => {
              const active = period === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setPeriod(opt.id)}
                  style={[styles.periodBtn, active && { backgroundColor: segActiveBg }]}
                >
                  <Text
                    style={[
                      styles.periodLabel,
                      { color: active ? segActiveFg : colors.textSecondary, fontSize: scaleFont(12.5) },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <ScheduleBlock
          title="Nallıhan’dan Kalkış"
          value={activeFrom}
          highlightNext={highlightNext}
          ink={ink}
          colors={colors}
          scaleFont={scaleFont}
        />
        <ScheduleBlock
          title={returnDirectionTitle(route, isEgo)}
          value={activeTo}
          highlightNext={highlightNext}
          ink={ink}
          colors={colors}
          scaleFont={scaleFont}
        />

        {(route.studentPrice || route.civilPrice) ? (
          <View style={[styles.priceRow, { borderTopColor: colors.border }]}>
            {route.studentPrice ? (
              <Text style={[styles.priceTag, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Öğrenci  </Text>
                {route.studentPrice}
              </Text>
            ) : null}
            {route.civilPrice ? (
              <Text style={[styles.priceTag, { color: colors.textPrimary, fontSize: scaleFont(13) }]}>
                <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Sivil  </Text>
                {route.civilPrice}
              </Text>
            ) : null}
          </View>
        ) : null}

        {route.notes ? (
          <Text style={[styles.notes, { color: colors.textSecondary, fontSize: scaleFont(12.5) }]}>
            {route.notes}
          </Text>
        ) : null}

        {phoneItems.length > 0 ? (
          <View style={styles.phonesWrap}>
            {phoneItems.map((ph) => (
              <ScalePressable
                key={ph.label}
                accessibilityRole="button"
                accessibilityLabel={`Ara ${ph.label}`}
                onPress={() => Linking.openURL(`${'tel'}:${ph.tel}`).catch(() => {})}
                style={[styles.phoneBtn, { borderColor: colors.border }]}
              >
                <Ionicons name="call-outline" size={14} color={ink} />
                <Text style={[styles.phoneText, { color: colors.textPrimary, fontSize: scaleFont(12.5) }]}>
                  {ph.label}
                </Text>
              </ScalePressable>
            ))}
          </View>
        ) : null}

        {posterImage ? (
          <ScalePressable
            accessibilityRole="button"
            onPress={() => setPosterOpen(true)}
            style={[styles.posterBtn, { borderColor: colors.border }]}
          >
            <Ionicons name="document-text-outline" size={15} color={ink} />
            <Text style={[styles.posterBtnText, { color: colors.textPrimary, fontSize: scaleFont(12.5) }]}>
              Orijinal Tarife Afişini Gör
            </Text>
          </ScalePressable>
        ) : null}
      </View>

      <Modal visible={posterOpen} transparent animationType="fade" onRequestClose={() => setPosterOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPosterOpen(false)}>
          <View style={styles.modalCard}>
            <Image source={{ uri: posterImage }} resizeMode="contain" style={styles.modalImage} />
            <Pressable style={styles.modalClose} onPress={() => setPosterOpen(false)}>
              <Text style={styles.modalCloseText}>Kapat</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 15,
  },
  goldLine: {
    height: 2,
    width: '100%',
  },
  body: {
    padding: 15,
    gap: 10,
  },
  headRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  typeText: {
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cityText: {
    fontWeight: '600',
  },
  title: {
    fontWeight: '800',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  metaText: {
    flex: 1,
    lineHeight: 18,
  },
  periodRow: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  periodBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  periodLabel: {
    fontWeight: '700',
  },
  scheduleBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 6,
  },
  scheduleTitle: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  groupRow: {
    gap: 2,
  },
  groupLabel: {
    fontWeight: '700',
  },
  times: {
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  subTimes: {
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  plainSchedule: {
    lineHeight: 19,
  },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  priceTag: {
    fontWeight: '700',
  },
  notes: {
    lineHeight: 18,
  },
  phonesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  phoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  phoneText: {
    fontWeight: '600',
  },
  posterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  posterBtnText: {
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    alignItems: 'center',
    gap: 14,
  },
  modalImage: {
    width: '100%',
    height: 460,
    borderRadius: 12,
  },
  modalClose: {
    backgroundColor: '#DFC070',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
  },
  modalCloseText: {
    color: '#0B1633',
    fontWeight: '800',
  },
});
