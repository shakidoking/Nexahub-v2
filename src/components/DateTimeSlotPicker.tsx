import React, { useMemo, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Radii, Spacing } from '../theme';
import { Palette } from '../theme';

export const TIME_OF_DAY_SLOTS = [
  'Morning (9 AM - 12 PM)',
  'Afternoon (12 PM - 4 PM)',
  'Late Afternoon (4 PM - 6 PM)',
  'Evening (6 PM - 8 PM)',
] as const;

export const formatMMDDYYYY = (d: Date): string => {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
};

export const getDefaultDateMMDDYYYY = (daysAhead = 1): string => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return formatMMDDYYYY(d);
};

interface Props {
  dateValue: string; // mm/dd/yyyy
  timeSlot: string;
  onChangeDate: (mmddyyyy: string) => void;
  onChangeTimeSlot: (slot: string) => void;
  palette: Palette;
  compact?: boolean;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const DateTimeSlotPicker: React.FC<Props> = ({
  dateValue,
  timeSlot,
  onChangeDate,
  onChangeTimeSlot,
  palette,
  compact = false,
}) => {
  const isDark = palette.mode === 'dark';
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [timeModalOpen, setTimeModalOpen] = useState(false);

  const initialCalDate = useMemo(() => {
    const parts = dateValue.split('/');
    if (parts.length === 3) {
      const m = parseInt(parts[0], 10) - 1;
      const d = parseInt(parts[1], 10);
      const y = parseInt(parts[2], 10);
      if (!isNaN(m) && !isNaN(d) && !isNaN(y)) {
        return new Date(y, m, d);
      }
    }
    return new Date();
  }, [dateValue]);

  const [viewYear, setViewYear] = useState(initialCalDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialCalDate.getMonth());

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const openCalendar = () => {
    setViewYear(initialCalDate.getFullYear());
    setViewMonth(initialCalDate.getMonth());
    setDateModalOpen(true);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const fieldBg = isDark ? palette.surface : '#FFFFFF';
  const fieldBorder = isDark ? palette.border : '#D1D5DB';

  return (
    <View style={styles.row}>
      {/* Left: PREFERRED DATE */}
      <View style={styles.col}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>
          PREFERRED DATE
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={openCalendar}
          style={[
            styles.field,
            compact && styles.fieldCompact,
            { backgroundColor: fieldBg, borderColor: fieldBorder },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.fieldText,
              compact && styles.fieldTextCompact,
              { color: dateValue ? palette.text : palette.textMuted },
            ]}
          >
            {dateValue || 'mm/dd/yyyy'}
          </Text>
          <Ionicons name="calendar-outline" size={compact ? 16 : 18} color={palette.text} />
        </TouchableOpacity>
      </View>

      {/* Right: TIME OF DAY */}
      <View style={[styles.col, { flex: 1.25 }]}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>
          TIME OF DAY
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setTimeModalOpen(true)}
          style={[
            styles.field,
            compact && styles.fieldCompact,
            { backgroundColor: fieldBg, borderColor: fieldBorder },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.fieldText,
              compact && styles.fieldTextCompact,
              { color: palette.text, flex: 1 },
            ]}
          >
            {timeSlot}
          </Text>
          <Ionicons
            name="chevron-down"
            size={compact ? 15 : 17}
            color={palette.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Calendar Date Modal */}
      <Modal
        visible={dateModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDateModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalBackdrop}
          onPress={() => setDateModalOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.calHeader}>
              <TouchableOpacity onPress={prevMonth} style={styles.calNavBtn}>
                <Ionicons name="chevron-back" size={18} color={palette.text} />
              </TouchableOpacity>
              <Text style={[styles.calMonthTitle, { color: palette.text }]}>
                {MONTH_NAMES[viewMonth]} {viewYear}
              </Text>
              <TouchableOpacity onPress={nextMonth} style={styles.calNavBtn}>
                <Ionicons name="chevron-forward" size={18} color={palette.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((w) => (
                <Text
                  key={w}
                  style={[styles.weekCell, { color: palette.textMuted }]}
                >
                  {w}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const cellStr = formatMMDDYYYY(new Date(viewYear, viewMonth, day));
                const isSelected = cellStr === dateValue;
                return (
                  <TouchableOpacity
                    key={cellStr}
                    style={[
                      styles.dayCell,
                      isSelected && { backgroundColor: palette.accent },
                    ]}
                    onPress={() => {
                      onChangeDate(cellStr);
                      setDateModalOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        { color: isSelected ? '#FFFFFF' : palette.text },
                        isSelected && { fontWeight: '800' },
                      ]}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Time of Day Dropdown Modal */}
      <Modal
        visible={timeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTimeModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalBackdrop}
          onPress={() => setTimeModalOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.dropdownTitle, { color: palette.text }]}>
              Select time of day
            </Text>
            {TIME_OF_DAY_SLOTS.map((slot) => {
              const selected = slot === timeSlot;
              return (
                <TouchableOpacity
                  key={slot}
                  style={[
                    styles.slotRow,
                    {
                      backgroundColor: selected ? palette.accentSoft : 'transparent',
                      borderColor: selected ? palette.accent + '55' : palette.border,
                    },
                  ]}
                  onPress={() => {
                    onChangeTimeSlot(slot);
                    setTimeModalOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.slotText,
                      {
                        color: selected ? palette.accent : palette.text,
                        fontWeight: selected ? '800' : '600',
                      },
                    ]}
                  >
                    {slot}
                  </Text>
                  {selected && (
                    <Ionicons name="checkmark-circle" size={18} color={palette.accent} />
                  )}
                </TouchableOpacity>
              );
            })}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  col: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 44,
  },
  fieldCompact: {
    paddingHorizontal: 9,
    paddingVertical: 8,
    minHeight: 38,
    borderRadius: 10,
  },
  fieldText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  fieldTextCompact: {
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 10,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  calNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekCell: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    paddingVertical: 4,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dropdownTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  slotText: {
    fontSize: 13.5,
  },
});
