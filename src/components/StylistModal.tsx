import { useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';

import Screen from '@/components/Screen';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Palette, Radius, Type } from '@/constants/theme';
import { askStylist, isStylistConfigured } from '@/services/stylistService';
import type { ClothingItem, Weather } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
  items: ClothingItem[];
  weather: Weather | null;
}

const EXAMPLES = ['Que mettre pour un entretien ?', 'Un mariage en octobre ?', 'Une soirée décontractée ?'];

export default function StylistModal({ visible, onClose, items, weather }: Props) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const trimmed = question.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError('');
    setAnswer('');
    try {
      setAnswer(await askStylist(trimmed, items, weather ?? undefined));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de contacter l’assistant.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Screen>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Header title="Styliste" subtitle="Décris l’occasion, il compose avec ton dressing" onClose={onClose} />
          <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
            <Card style={styles.card}>
              <TextInput
                style={styles.input}
                value={question}
                onChangeText={setQuestion}
                placeholder="Que mettre pour un entretien ?"
                placeholderTextColor={Palette.textSecondary}
                multiline
                maxLength={500}
                returnKeyType="send"
                onSubmitEditing={submit}
              />
              <View style={styles.examples}>
                {EXAMPLES.map((example) => (
                  <Pressable key={example} style={styles.example} onPress={() => setQuestion(example)} accessibilityRole="button">
                    <Text style={styles.exampleText}>{example}</Text>
                  </Pressable>
                ))}
              </View>
              <Button label={busy ? 'Il réfléchit…' : 'Proposer une tenue'} icon="creation" onPress={submit} busy={busy} disabled={!question.trim()} />
              <Text style={styles.privacy}>
                {isStylistConfigured()
                  ? `${items.length} pièces transmises sous forme de texte, sans leurs photos.`
                  : 'La connexion Gemini doit être configurée côté serveur pour activer les suggestions.'}
              </Text>
            </Card>

            {!!error && <Card style={styles.answerCard}><Text style={styles.error}>{error}</Text></Card>}
            {!!answer && <Card style={styles.answerCard}><Text style={styles.answerTitle}>Ta suggestion</Text><Text style={styles.answer}>{answer}</Text></Card>}
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { paddingHorizontal: 20, paddingTop: 4, gap: 16, paddingBottom: 50 },
  card: { gap: 14 },
  input: {
    minHeight: 96, borderRadius: Radius.tile, padding: 16, backgroundColor: Palette.surfaceRaised, color: Palette.text,
    fontSize: 17, lineHeight: 23, textAlignVertical: 'top',
  },
  examples: { gap: 8 },
  example: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.pill, backgroundColor: Palette.surfaceRaised },
  exampleText: { color: Palette.text, fontSize: 15 },
  privacy: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19 },
  answerCard: { gap: 8 },
  answerTitle: { ...Type.section },
  answer: { color: Palette.text, fontSize: 16, lineHeight: 24 },
  error: { color: Palette.danger, fontSize: 16, lineHeight: 22 },
});
