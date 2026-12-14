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
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';

import ScalePressable from '../../shared/components/ScalePressable';
import { useTheme } from '../../shared/context/ThemeContext';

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

function ScheduleBlock({ title, value, palette, scaleFont }) {
  const groups = parseScheduleGroups(value);
  if (!groups.length) return null;

  return (
    <View style={[styles.scheduleBlock, { backgroundColor: palette.innerBg, borderColor: palette.divider }]}>
      <Text style={[styles.scheduleTitle, { color: palette.muted, fontSize: scaleFont(11.5) }]}>
        {title}
      </Text>

      <View style={styles.groupsWrap}>
        {groups.map((group, gIdx) => (
          <View
            key={`${group.label}-${gIdx}`}
            style={[
              styles.groupRow,
              gIdx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.divider, paddingTop: 8 },
            ]}
          >
            {group.label ? (
              <Text style={[styles.groupLabel, { color: palette.accent, fontSize: scaleFont(11.5) }]}>
                {group.label}
              </Text>
            ) : null}

            {group.chips.length > 0 ? (
              <View style={styles.chipsWrap}>
                {group.chips.map((t, i) => (
                  <View
                    key={`${t}-${i}`}
                    style={[styles.timeChip, { backgroundColor: palette.chipBg, borderColor: palette.chipBorder }]}
                  >
                    <Ionicons name="time-outline" size={12} color={palette.accent} />
                    <Text style={[styles.timeChipText, { color: palette.title, fontSize: scaleFont(13) }]}>
                      {t}
                    </Text>
                  </View>
                ))}
                {group.subChips.map((s, i) => (
                  <View
                    key={`sub-${s}-${i}`}
                    style={[styles.subChip, { backgroundColor: palette.subChipBg, borderColor: palette.divider }]}
                  >
                    <Ionicons name="location-outline" size={11} color={palette.muted} />
                    <Text style={[styles.subChipText, { color: palette.body, fontSize: scaleFont(12) }]}>
                      {s}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.plainSchedule, { color: palette.body, fontSize: scaleFont(13) }]}>
                {group.plainText}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function TransportRouteCard({ route }) {
  const { colors, scaleFont } = useTheme();
  const [period, setPeriod] = useState('weekday');
  const [posterOpen, setPosterOpen] = useState(false);

  const isDark = !colors?.background || /^#?[0-5]/i.test(String(colors.background).trim());
  const isEgo = route.cityKey === 'ankara' && route.serviceType === 'ego';
  const hasWeekend = Boolean(route.weekendFromNallihan || route.weekendToNallihan);
  const phoneItems = parsePhones(route.phones);

  const palette = isDark
    ? {
        cardBg: isEgo ? '#121E36' : '#1E1510',
        border: isEgo ? 'rgba(96, 165, 250, 0.35)' : 'rgba(205, 162, 92, 0.34)',
        title: '#F7EFE2',
        body: '#D4C7B8',
        muted: '#A69686',
        divider: isEgo ? 'rgba(147, 197, 253, 0.18)' : 'rgba(205, 162, 92, 0.2)',
        innerBg: isEgo ? 'rgba(15, 23, 42, 0.6)' : 'rgba(26, 17, 11, 0.65)',
        chipBg: isEgo ? 'rgba(30, 64, 175, 0.35)' : 'rgba(140, 89, 48, 0.26)',
        subChipBg: isEgo ? 'rgba(15, 23, 42, 0.85)' : 'rgba(42, 27, 17, 0.8)',
        chipBorder: isEgo ? 'rgba(147, 197, 253, 0.4)' : 'rgba(223, 192, 112, 0.38)',
        accent: isEgo ? '#93C5FD' : '#E6C27A',
      }
    : {
        cardBg: isEgo ? '#F1F6FD' : '#FAF4EA',
        border: isEgo ? '#BFDBFE' : '#D4BC96',
        title: '#1E1915',
        body: '#4A3E35',
        muted: '#6E5E52',
        divider: isEgo ? '#DBEAFE' : '#E4D3BA',
        innerBg: isEgo ? '#FFFFFF' : '#F3E9DA',
        chipBg: isEgo ? '#EFF6FF' : '#EFE2CE',
        subChipBg: isEgo ? '#F8FAFC' : '#F7EFE3',
        chipBorder: isEgo ? '#93C5FD' : '#C9A875',
        accent: isEgo ? '#1D4ED8' : '#7C4D25',
      };

  const activeFrom = period === 'weekend' ? route.weekendFromNallihan : route.weekdayFromNallihan;
  const activeTo = period === 'weekend' ? route.weekendToNallihan : route.weekdayToNallihan;

  return (
    <View style={[styles.card, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
      <LinearGradient
        colors={
          isEgo
            ? ['#1E3A8A', '#3B82F6', '#93C5FD', '#3B82F6', '#1E3A8A']
            : ['#3B2212', '#8C5930', '#C48D4F', '#8C5930', '#3B2212']
        }
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.topTrim}
      />

      <View style={styles.body}>
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.typePill,
              {
                backgroundColor: isEgo ? '#1D4ED8' : '#4A2C19',
                borderColor: isEgo ? '#60A5FA' : '#C48D4F',
              },
            ]}
          >
            <Ionicons name={isEgo ? 'bus' : 'bus-outline'} size={12} color="#FFFFFF" />
            <Text style={[styles.typeText, { fontSize: scaleFont(11) }]}>
              {isEgo ? 'EGO Belediye' : 'Seyahat Firması'}
            </Text>
          </View>

          <View style={[styles.cityPill, { borderColor: palette.chipBorder, backgroundColor: palette.chipBg }]}>
            <Text style={[styles.cityText, { color: palette.accent, fontSize: scaleFont(11) }]}>
              Nallıhan ↔ {route.cityLabel}
            </Text>
          </View>
        </View>

        <Text style={[styles.title, { color: palette.title, fontSize: scaleFont(17.5) }]}>
          {route.companyName}
        </Text>

        {route.activeDays ? (
          <View style={styles.metaLine}>
            <Ionicons name="calendar-outline" size={14} color={palette.accent} />
            <Text style={[styles.metaText, { color: palette.body, fontSize: scaleFont(12.5) }]}>
              {route.activeDays}
            </Text>
          </View>
        ) : null}

        {route.routeSummary ? (
          <View style={styles.metaLine}>
            <Ionicons name="git-branch-outline" size={14} color={palette.muted} />
            <Text style={[styles.metaText, { color: palette.muted, fontSize: scaleFont(12) }]}>
              {route.routeSummary}
            </Text>
          </View>
        ) : null}

        {hasWeekend ? (
          <View style={[styles.periodRow, { backgroundColor: palette.innerBg, borderColor: palette.divider }]}>
            <Pressable
              onPress={() => setPeriod('weekday')}
              style={[
                styles.periodBtn,
                period === 'weekday' && {
                  backgroundColor: isEgo ? '#1D4ED8' : '#4A2C19',
                },
              ]}
            >
              <Text
                style={[
                  styles.periodLabel,
                  { color: period === 'weekday' ? '#FFFFFF' : palette.muted, fontSize: scaleFont(12.5) },
                ]}
              >
                Hafta İçi
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPeriod('weekend')}
              style={[
                styles.periodBtn,
                period === 'weekend' && {
                  backgroundColor: isEgo ? '#1D4ED8' : '#4A2C19',
                },
              ]}
            >
              <Text
                style={[
                  styles.periodLabel,
                  { color: period === 'weekend' ? '#FFFFFF' : palette.muted, fontSize: scaleFont(12.5) },
                ]}
              >
                Hafta Sonu
              </Text>
            </Pressable>
          </View>
        ) : null}

        <ScheduleBlock
          title="Nallıhan’dan Kalkış"
          value={activeFrom}
          palette={palette}
          scaleFont={scaleFont}
        />
        <ScheduleBlock
          title={returnDirectionTitle(route, isEgo)}
          value={activeTo}
          palette={palette}
          scaleFont={scaleFont}
        />

        {(route.studentPrice || route.civilPrice) ? (
          <View style={styles.priceRow}>
            {route.studentPrice ? (
              <Text style={[styles.priceTag, { color: palette.accent, fontSize: scaleFont(12.5) }]}>
                Öğrenci: {route.studentPrice}
              </Text>
            ) : null}
            {route.civilPrice ? (
              <Text style={[styles.priceTag, { color: palette.body, fontSize: scaleFont(12.5) }]}>
                Sivil: {route.civilPrice}
              </Text>
            ) : null}
          </View>
        ) : null}

        {route.notes ? (
          <Text style={[styles.notes, { color: palette.muted, fontSize: scaleFont(12.5) }]}>
            {route.notes}
          </Text>
        ) : null}

        {phoneItems.length > 0 ? (
          <View style={styles.phonesWrap}>
            {phoneItems.map((ph) => (
              <ScalePressable
                key={ph.label}
                onPress={() => Linking.openURL(`${'tel'}:${ph.tel}`).catch(() => {})}
                style={[
                  styles.phoneBtn,
                  { borderColor: palette.chipBorder, backgroundColor: palette.innerBg },
                ]}
              >
                <Ionicons name="call-outline" size={14} color={palette.accent} />
                <Text style={[styles.phoneText, { color: palette.title, fontSize: scaleFont(12) }]}>
                  {ph.label}
                </Text>
              </ScalePressable>
            ))}
          </View>
        ) : null}

        {route.posterImage ? (
          <ScalePressable
            onPress={() => setPosterOpen(true)}
            style={[
              styles.posterBtn,
              { borderColor: palette.chipBorder, backgroundColor: palette.chipBg },
            ]}
          >
            <Ionicons name="document-text-outline" size={15} color={palette.accent} />
            <Text style={[styles.posterBtnText, { color: palette.title, fontSize: scaleFont(12.5) }]}>
              Orijinal Tarife Afişini Gör
            </Text>
          </ScalePressable>
        ) : null}
      </View>

      <Modal visible={posterOpen} transparent animationType="fade" onRequestClose={() => setPosterOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPosterOpen(false)}>
          <View style={styles.modalCard}>
            <Image source={{ uri: route.posterImage }} resizeMode="contain" style={styles.modalImage} />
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
  topTrim: {
    height: 4,
    width: '100%',
  },
  body: {
    padding: 15,
    gap: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  typeText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  cityPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  cityText: {
    fontWeight: '700',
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
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    gap: 8,
  },
  scheduleTitle: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  groupsWrap: {
    gap: 8,
  },
  groupRow: {
    gap: 6,
  },
  groupLabel: {
    fontWeight: '700',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  timeChipText: {
    fontWeight: '700',
  },
  subChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  subChipText: {
    fontWeight: '600',
  },
  plainSchedule: {
    lineHeight: 19,
  },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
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
    fontWeight: '700',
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
    color: '#1E1510',
    fontWeight: '800',
  },
});
