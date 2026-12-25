import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import Screen from '@/components/Screen';
import { Palette, Radius, Type } from '@/constants/theme';
import {
  cancelMorningReminders, ensureNotificationPermission, ReminderError, scheduleMorningReminders, sendTestReminder,
} from '@/services/morningReminder';
import type { ReminderSettings } from './reminderSettings';
import { DEFAULT_REMINDER, loadReminderSettings, saveReminderSettings } from './reminderSettings';

const formatTime = (h: number, m: number) => `${h} h ${String(m).padStart(2, '0')}`;

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** Fenêtre de réglage du rappel du matin : interrupteur, heure (molettes), essai. */
export default function MorningReminderModal({ visible, onClose }: Props) {
  const [draft, setDraft] = useState<ReminderSettings>(DEFAULT_REMINDER);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  // Recharge les réglages enregistrés à chaque ouverture
  useEffect(() => {
    if (!visible) return;
    loadReminderSettings().then((settings) => {
      setStatus(null);
      setDraft(settings);
    });
  }, [visible]);

  // Le sélecteur travaille avec une date : on y place l'heure choisie
  const timeValue = useMemo(() => {
    const d = new Date();
    d.setHours(draft.hour, draft.minute, 0, 0);
    return d;
  }, [draft.hour, draft.minute]);

  const onTimeChange = (_event: unknown, date: Date) => {
    setDraft((d) => ({ ...d, hour: date.getHours(), minute: date.getMinutes() }));
  };

  // Android : le sélecteur s'ouvre dans une fenêtre système
  const openAndroidPicker = () =>
    DateTimePickerAndroid.open({ value: timeValue, mode: 'time', is24Hour: true, onValueChange: onTimeChange });

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setStatus(null);
    try {
      await task();
    } catch (e) {
      setStatus(e instanceof ReminderError ? e.message : 'Une erreur est survenue. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  const askSettings = () =>
    Alert.alert(
      'Notifications désactivées',
      'Autorise les notifications pour cette app dans les réglages du téléphone.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Ouvrir les réglages', onPress: () => Linking.openSettings() },
      ],
    );

  const save = () =>
    run(async () => {
      if (!draft.enabled) {
        await cancelMorningReminders();
        await saveReminderSettings(draft);
        setStatus('Rappel désactivé.');
        return;
      }
      if (!(await ensureNotificationPermission())) {
        setDraft((d) => ({ ...d, enabled: false }));
        askSettings();
        return;
      }
      await saveReminderSettings(draft);
      const count = await scheduleMorningReminders(draft);
      setStatus(`C’est réglé : rappel à ${formatTime(draft.hour, draft.minute)}, ${count} matin${count > 1 ? 's' : ''} programmé${count > 1 ? 's' : ''}.`);
    });

  const test = () =>
    run(async () => {
      if (!(await ensureNotificationPermission())) {
        askSettings();
        return;
      }
      await sendTestReminder();
      setStatus('Elle arrive dans 5 secondes. Pour la voir comme le matin, quitte l’app.');
    });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Screen>
        <Header title="Rappel du matin" subtitle="La météo du jour et ta tenue, à l’heure où tu t’habilles" onClose={onClose} />
        <View style={styles.body}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Recevoir le rappel</Text>
            <Switch
              accessibilityLabel="Recevoir le rappel"
              value={draft.enabled}
              onValueChange={(enabled) => setDraft((d) => ({ ...d, enabled }))}
              trackColor={{ true: Palette.accentFill }}
            />
          </View>

          {/* Heure : molettes comme les réveils de l'iPhone */}
          <View style={[styles.timeBox, !draft.enabled && styles.disabled]} pointerEvents={draft.enabled ? 'auto' : 'none'}>
            {Platform.OS === 'ios' ? (
              <DateTimePicker
                value={timeValue}
                mode="time"
                display="spinner"
                locale="fr-FR"
                onValueChange={onTimeChange}
                style={styles.picker}
              />
            ) : (
              <Pressable onPress={openAndroidPicker} style={styles.androidTime}>
                <Text style={styles.time}>{formatTime(draft.hour, draft.minute)}</Text>
                <Text style={styles.text}>Touche pour changer l’heure</Text>
              </Pressable>
            )}
          </View>

          <Text style={styles.text}>
            Ouvre l’app au moins une fois tous les 14 jours : c’est là que les prévisions se mettent à jour.
          </Text>
          {draft.enabled && (
            <Button label="Envoyer un essai" icon="bell-ring-outline" kind="soft" onPress={test} disabled={busy} />
          )}
        </View>

        <SafeAreaView edges={['bottom']} style={styles.footer}>
          {status && <Text style={styles.status}>{status}</Text>}
          <Button label="Enregistrer" onPress={save} busy={busy} />
        </SafeAreaView>
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 4, gap: 14 },
  text: { color: Palette.textSecondary, fontSize: 15, lineHeight: 21 },
  row: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: Radius.card, padding: 18, backgroundColor: Palette.surface,
  },
  rowLabel: { fontSize: 17, fontWeight: '600', color: Palette.text },
  timeBox: { borderRadius: Radius.card, paddingVertical: 4, overflow: 'hidden', backgroundColor: Palette.surface },
  disabled: { opacity: 0.4 },
  picker: { height: 200, alignSelf: 'center' },
  androidTime: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  time: { ...Type.number, fontSize: 44 },
  status: { color: Palette.text, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, gap: 12 },
});
