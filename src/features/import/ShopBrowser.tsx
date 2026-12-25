import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Keyboard, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Button } from '@/components/Button';
import { Header, IconButton } from '@/components/Header';
import { Palette, Radius } from '@/constants/theme';
import type { Shop } from '@/features/onboarding/profile';
import { EXTRACT_SCRIPT, type RawItem } from './importUtils';

// Mets false pour tester : aucune session n'est alors effacée à la fermeture (moins de risques de boucle de connexion)
const PRIVATE_MODE = true;

// Seules ces adresses restent dans l'app ; les liens du type « zara://... » ouvriraient l'app de la boutique
const allowRequest = (url: string) => /^(https?:|about:|data:|blob:)/i.test(url);

interface Props {
  shop: Shop;
  foundCount: number;
  onItems: (items: RawItem[]) => number; // renvoie le nombre de nouveaux articles
  onClose: () => void;
  onReview: () => void;
}

export default function ShopBrowser({ shop, foundCount, onItems, onClose, onReview }: Props) {
  const webRef = useRef<WebView>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);

  // Si ces lignes réapparaissent dans le terminal pendant la saisie, l'écran a été recréé
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardWillShow', () => console.log('[cycle] clavier visible')),
      Keyboard.addListener('keyboardDidHide', () => console.log('[cycle] clavier masqué')),
      AppState.addEventListener('change', (s) => console.log('[cycle] AppState =', s)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  const analyze = () => {
    setStatus('Analyse de la page…');
    webRef.current?.injectJavaScript(EXTRACT_SCRIPT);
  };

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'items') {
        const added = onItems(msg.items as RawItem[]);
        setStatus(
          added > 0
            ? `${added} nouvel${added > 1 ? 's' : ''} article${added > 1 ? 's' : ''} trouvé${added > 1 ? 's' : ''}.`
            : "Aucun nouvel article. Ouvre la liste de tes commandes et fais défiler la page avant de réessayer.",
        );
      } else {
        setStatus("Cette page n'a pas pu être analysée.");
      }
    } catch {
      setStatus("Cette page n'a pas pu être analysée.");
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Header title={shop.name} onClose={onClose}>
        <IconButton icon={guideOpen ? 'chevron-up' : 'help'} label={guideOpen ? 'Masquer l’aide' : 'Afficher l’aide'} onPress={() => setGuideOpen((o) => !o)} />
      </Header>

      {/* Guide pas à pas */}
      {guideOpen && (
        <View style={styles.guide}>
          {[
            `Connecte-toi à ton compte ${shop.name}. L’app ne voit pas tes identifiants.`,
            'Ouvre « Mes commandes » (ou « Historique d’achats »).',
            'Fais défiler la liste pour charger les images, puis touche « Analyser la page ».',
            'Répète sur d’autres pages si besoin, puis touche « Voir les articles ».',
          ].map((line, i) => (
            <View key={line} style={styles.guideLine}>
              <Text style={styles.guideNumber}>{i + 1}</Text>
              <Text style={styles.guideText}>{line}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.web}>
        <WebView
          ref={webRef}
          source={{ uri: shop.url }}
          incognito={PRIVATE_MODE} // aucune session conservée après la fermeture
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={['https://*', 'http://*']}
          applicationNameForUserAgent="Version/17.5 Mobile/15E148 Safari/604.1" // se présente comme Safari
          allowsLinkPreview={false}
          onShouldStartLoadWithRequest={(req) => {
            if (allowRequest(req.url)) return true;
            setStatus("Le site a voulu ouvrir son application : redirection bloquée.");
            return false;
          }}
          // La page web a manqué de mémoire : on la recharge au lieu de la laisser vide
          onContentProcessDidTerminate={() => webRef.current?.reload()}
          onRenderProcessGone={() => webRef.current?.reload()}
          onError={() => setStatus("Cette page n'a pas pu se charger. Vérifie ta connexion.")}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onMessage={onMessage}
        />
        {loading && (
          <View style={styles.loader} pointerEvents="none">
            <ActivityIndicator />
          </View>
        )}
      </View>

      <View style={styles.bar}>
        {status && <Text style={styles.status}>{status}</Text>}
        <View style={styles.barRow}>
          <Button label="Analyser la page" kind={foundCount ? 'soft' : 'primary'} style={styles.btn} onPress={analyze} />
          {foundCount > 0 && <Button label={`Voir les articles (${foundCount})`} style={styles.btn} onPress={onReview} />}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.background },
  guide: { backgroundColor: Palette.accentSoft, marginHorizontal: 20, marginBottom: 12, borderRadius: Radius.tile, padding: 14, gap: 8 },
  guideLine: { flexDirection: 'row', gap: 10 },
  guideNumber: { width: 14, color: Palette.accent, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  guideText: { flex: 1, color: Palette.text, fontSize: 15, lineHeight: 20 },
  web: { flex: 1 },
  loader: { position: 'absolute', top: 12, alignSelf: 'center' },
  bar: { paddingHorizontal: 20, paddingVertical: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.border },
  barRow: { flexDirection: 'row', gap: 10 },
  status: { color: Palette.textSecondary, fontSize: 15, lineHeight: 20 },
  btn: { flex: 1, paddingHorizontal: 12 },
});
