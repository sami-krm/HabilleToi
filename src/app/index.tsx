import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import CityPickerModal from '@/components/CityPickerModal';
import { ListRow } from '@/components/ListRow';
import LoadingScreen from '@/components/loading-screen';
import { OutfitBoard } from '@/components/OutfitBoard';
import { OutfitSwipeDeck } from '@/components/OutfitSwipeDeck';
import type { SwipeDeckHandle, SwipeDirection } from '@/components/OutfitSwipeDeck';
import ProfileModal from '@/components/ProfileModal';
import StylistModal from '@/components/StylistModal';
import WeatherDetailsModal from '@/components/WeatherDetailsModal';
import WeeklyPlanModal from '@/components/WeeklyPlanModal';
import { TYPE_LABELS } from '@/constants/clothing';
import { Palette, Radius, TabBarSpace, Type } from '@/constants/theme';
import { HourStrip } from '@/features/home/HourStrip';
import { hookPosition, OccasionRail } from '@/features/home/OccasionRail';
import { HEADER_HEIGHT, WeatherHeader } from '@/features/home/WeatherHeader';
import { shouldShowTutorial, startTour, TourTarget } from '@/features/tutorial/tour';
import { useHistory } from '@/hooks/useHistory';
import { useProfile } from '@/hooks/useProfile';
import { useWardrobe } from '@/hooks/useWardrobe';
import { daysAgo } from '@/services/historyUtils';
import { generateOutfit, outfitSignature } from '@/services/outfitGenerator';
import { refreshMorningReminders } from '@/services/morningReminder';
import { getCurrentWeather, saveLocation, WeatherError, type SavedLocation } from '@/services/weatherService';
import { weatherAdvice } from '@/services/weatherAdvice';
import { weatherSymbol } from '@/services/weatherIcon';
import { findCalendarOccasion } from '@/services/calendarOccasion';
import { updateDailyOutfitWidget } from '@/widgets/updateDailyOutfitWidget';
import { loadFavorites, loadHistory, saveFavorites } from '@/storage/wardrobeStorage';
import {
  loadComfortFeedback, loadLaundryThresholds, loadOutfitPreferences, recordOutfitPreference, saveComfortFeedback,
  type ComfortEntry, type OutfitPreferences,
} from '@/storage/preferences';
import type { ComfortFeedback, Outfit, Style, Weather } from '@/types';

const HOUR = 3_600_000;
const DECK_SIZE = 2; // la tenue du dessus + celle qui attend derrière
const WIDGET_OUTFITS = 5;

export default function HomeScreen() {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [error, setError] = useState<{ message: string; needsCity: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [chosenOccasion, setOccasion] = useState<Style | null>(null); // null : le style du quotidien, choisi dans le profil
  const [queue, setQueue] = useState<Outfit[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [stylistOpen, setStylistOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [weekOpen, setWeekOpen] = useState(false);
  const [dayOffset, setDayOffset] = useState(0);
  const [calendarHint, setCalendarHint] = useState<Style | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [preferences, setPreferences] = useState<OutfitPreferences>({ liked: {}, rejected: {} });
  const [comfort, setComfort] = useState<ComfortEntry[]>([]);
  const [changing, setChanging] = useState(false); // on veut une autre tenue que celle déjà portée aujourd'hui
  const [scrolled, setScrolled] = useState(false); // le paysage est sorti de l'écran
  const [dealt, setDealt] = useState(false); // les premières tenues sont tirées
  const seenRef = useRef<Set<string>>(new Set());
  const deckRef = useRef<SwipeDeckHandle>(null);
  const scrollRef = useRef<ScrollView>(null);
  const hasWeatherRef = useRef(false);
  const calendarStyleRef = useRef<Style | null>(null);
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();

  const { items, reload, setClean } = useWardrobe();
  const { entries: history, reload: reloadHistory, addWorn, removeEntry } = useHistory();
  const { profile, update: updateProfile } = useProfile();

  const occasion = chosenOccasion ?? profile.style;
  const outfit = queue[0] ?? null;

  useFocusEffect(
    useCallback(() => {
      reload();
      reloadHistory();
    }, [reload, reloadHistory]),
  );
  useEffect(() => { loadOutfitPreferences().then(setPreferences); }, []);
  // Tuto de présentation : une seule fois, quand l'écran est affiché (pas par-dessus la demande de position)
  useEffect(() => { if (dealt) shouldShowTutorial().then((show) => show && startTour()); }, [dealt]);
  useEffect(() => { loadComfortFeedback().then(setComfort); }, []);
  // Moyenne des derniers ressentis : négatif si l'on a souvent eu froid, positif si l'on a eu chaud
  const recentComfort = comfort.slice(0, 12);
  const comfortBias = recentComfort.length
    ? recentComfort.reduce((sum, { feedback }) => sum + (feedback === 'too_cold' ? -1 : feedback === 'too_hot' ? 1 : 0), 0) / recentComfort.length * 3
    : 0;
  // Degrés ajoutés à la météo pour cette personne : la tenue et le conseil s'accordent
  const feltOffset = (profile.cold === 'frileux' ? -4 : profile.cold === 'chaud' ? 4 : 0) + comfortBias;

  useEffect(() => {
    let active = true;
    const previousStyle = calendarStyleRef.current;
    if (!profile.calendarEnabled) {
      calendarStyleRef.current = null;
      if (previousStyle) setOccasion((current) => current === previousStyle ? null : current);
      return () => { active = false; };
    }

    const target = new Date();
    target.setDate(target.getDate() + dayOffset);
    findCalendarOccasion(target).then((detected) => {
      if (!active) return;
      if (detected) {
        calendarStyleRef.current = detected.style;
        setCalendarHint(detected.style);
        setOccasion(detected.style);
      } else {
        calendarStyleRef.current = null;
        setCalendarHint(null);
        if (previousStyle) setOccasion((current) => current === previousStyle ? null : current);
      }
    }).catch(() => {
      if (active) setCalendarHint(null);
    });
    return () => { active = false; };
  }, [dayOffset, profile.calendarEnabled]);

  const loadWeather = useCallback(async () => {
    if (!hasWeatherRef.current) setLoading(true);
    setError(null);
    try {
      setWeather(await getCurrentWeather(dayOffset));
      hasWeatherRef.current = true;
    } catch (e) {
      const known = e instanceof WeatherError;
      setError({ message: known ? e.message : 'Erreur inattendue.', needsCity: known && e.code === 'NO_POSITION' });
    } finally {
      setLoading(false);
    }
  }, [dayOffset]);
  useEffect(() => {
    const timer = setTimeout(() => { loadWeather(); }, 0);
    return () => clearTimeout(timer);
  }, [loadWeather]);
  useEffect(() => {
    let previous = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (previous.match(/inactive|background/) && next === 'active') loadWeather();
      previous = next;
    });
    return () => sub.remove();
  }, [loadWeather]);
  const onRefresh = useCallback(async () => { setRefreshing(true); await loadWeather(); setRefreshing(false); }, [loadWeather]);
  const chooseCity = useCallback(async (location: SavedLocation | null) => {
    await saveLocation(location);
    setCityOpen(false);
    await loadWeather();
    refreshMorningReminders().catch(() => { });
  }, [loadWeather]);

  // Remet à jour les rappels du matin avec la dernière prévision (sans bloquer l'écran)
  useEffect(() => { refreshMorningReminders().catch(() => { }); }, []);

  /** Tire une nouvelle tenue absente de `seen`, et l'y ajoute. */
  const drawFrom = useCallback((seen: Set<string>): Outfit | null => {
    if (!weather) return null;
    const felt = {
      ...weather,
      temperature: weather.temperature + feltOffset,
      hours: weather.hours?.map((hour) => ({ ...hour, temperature: hour.temperature + feltOffset })),
    };
    const next = generateOutfit(items, felt, occasion, seen, history, preferences);
    if (next) seen.add(outfitSignature(next.items));
    return next;
  }, [history, items, occasion, weather, preferences, feltOffset]);

  /** Tire une nouvelle tenue jamais vue dans cette série. */
  const draw = useCallback(() => drawFrom(seenRef.current), [drawFrom]);

  // Widget : quelques tenues d'avance, que son bouton fait défiler sans ouvrir l'app
  useEffect(() => {
    if (dayOffset !== 0 || !weather) return;
    const seen = new Set<string>();
    const outfits: { id: string; uri: string }[][] = [];
    while (outfits.length < WIDGET_OUTFITS) {
      const next = drawFrom(seen);
      if (!next) break;
      outfits.push(next.items.map(({ id, uri }) => ({ id, uri })));
    }
    const hasRange = weather.maxTemperature !== undefined && weather.minTemperature !== undefined;
    updateDailyOutfitWidget({
      city: weather.city ?? '',
      temperature: hasRange ? `${Math.round(weather.maxTemperature!)}°/${Math.round(weather.minTemperature!)}°` : `${Math.round(weather.temperature)}°`,
      weatherSymbol: weatherSymbol(weather.weatherCode, weather.isDay),
      outfits,
    });
  }, [dayOffset, drawFrom, weather]);

  /** Repart de zéro : nouvelle série de tenues. */
  const resetDeck = useCallback(() => {
    seenRef.current = new Set();
    const fresh: Outfit[] = [];
    while (fresh.length < DECK_SIZE) {
      const next = draw();
      if (!next) break;
      fresh.push(next);
    }
    setQueue(fresh);
    if (weather) setDealt(true);
  }, [draw, weather]);

  // Nouvelle série quand la météo, l'occasion, le dressing ou l'historique changent
  useEffect(() => {
    const timer = setTimeout(resetDeck, 0);
    return () => clearTimeout(timer);
  }, [resetDeck]);

  // ---------- Favoris ----------
  const addFavorite = useCallback(async (current: Outfit) => {
    const favs = await loadFavorites();
    await saveFavorites([...favs, { id: String(Date.now()), itemIds: current.items.map((i) => i.id), createdAt: Date.now() }]);
  }, []);

  // ---------- Swipe ----------
  const handleSwipe = useCallback((direction: SwipeDirection) => {
    const current = queue[0];
    if (!current) return;

    // L'interface avance tout de suite ; l'enregistrement se fait en arrière-plan
    const extra = draw();
    setQueue([...queue.slice(1), ...(extra ? [extra] : [])]);

    const signature = outfitSignature(current.items);
    recordOutfitPreference(signature, direction).then(() => loadOutfitPreferences().then(setPreferences)).catch(() => { });
    if (direction === 'right') {
      addFavorite(current).catch(() => Alert.alert('Erreur', "Impossible d'ajouter cette tenue aux favoris."));
    }
  }, [addFavorite, draw, queue]);

  // ---------- Tenue portée ----------
  // Celle choisie aujourd'hui reste affichée : on peut rouvrir l'app et la retrouver
  const worn = dayOffset === 0 ? history.find((entry) => daysAgo(entry.wornAt) === 0) : undefined;
  const wornItems = worn ? worn.itemIds.flatMap((id) => items.find((item) => item.id === id) ?? []) : [];
  const showWorn = wornItems.length > 0 && !changing;

  const markWorn = async () => {
    if (!outfit) return;
    const ids = outfit.items.map((i) => i.id);
    if (worn) {
      // On a changé d'avis : l'autre tenue n'a pas été portée, ses pièces envoyées au sale reviennent
      await removeEntry(worn.id);
      const unworn = wornItems.filter((item) => !item.clean && !ids.includes(item.id)).map((item) => item.id);
      if (unworn.length) await setClean(unworn, true);
    }
    await addWorn(ids);
    const [thresholds, allHistory] = await Promise.all([loadLaundryThresholds(), loadHistory()]);
    const dirtyIds = outfit.items.filter((item) => allHistory.filter((entry) => entry.itemIds.includes(item.id) && entry.wornAt > (item.lastWashedAt ?? 0)).length >= thresholds[item.type]).map((item) => item.id);
    if (dirtyIds.length) await setClean(dirtyIds, false);
    setChanging(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  // On demande le ressenti une fois la tenue vraiment portée (4 h après), et jusqu'au lendemain
  const [openedAt] = useState(Date.now);
  const toRate = history.find(({ wornAt }) => openedAt - wornAt > 4 * HOUR && openedAt - wornAt < 36 * HOUR);
  const askComfort = toRate && !comfort.some((entry) => entry.wornAt === toRate.wornAt);
  const answerComfort = (wornAt: number, feedback: ComfortFeedback) => {
    const entry = { wornAt, feedback, temperature: weather?.temperature ?? 20 };
    setComfort((entries) => [entry, ...entries]);
    saveComfortFeedback(entry).catch(() => {});
  };

  // ---------- Rendu ----------
  // On attend aussi les premières tenues : sinon « Tu as tout vu » clignote au lancement
  if (!weather || !dealt) {
    return (
      <LoadingScreen>
        {!loading && !weather && (
          <>
            <Text style={styles.waitingText}>{error?.message ?? 'Météo indisponible.'}</Text>
            {/* Sans position, réessayer ne change rien : la ville passe en premier */}
            <View style={[styles.waitingButtons, error?.needsCity && styles.cityFirst]}>
              <Button label="Réessayer" kind={error?.needsCity ? 'veil' : 'sun'} onPress={loadWeather} />
              <Button label="Choisir une ville" kind={error?.needsCity ? 'sun' : 'veil'} onPress={() => setCityOpen(true)} />
            </View>
          </>
        )}
        <CityPickerModal visible={cityOpen} onClose={() => setCityOpen(false)} onSelect={chooseCity} />
      </LoadingScreen>
    );
  }

  const toUnit = (t: number) => Math.round(profile.unit === 'F' ? t * 9 / 5 + 32 : t);
  const advice = weatherAdvice(weather, feltOffset);
  const name = profile.name.trim();
  const cardHeight = Math.max(250, Math.min(380, Math.round(height * 0.36)));
  const dirtyCount = items.filter((item) => !item.clean).length;
  const scrollToTop = () => scrollRef.current?.scrollTo({ y: 0 });

  return (
    <View style={styles.root}>
      {focused && <StatusBar style={scrolled ? 'auto' : 'light'} />}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > HEADER_HEIGHT + top / 2)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Palette.white} />}
      >
        <View style={styles.aboveSky} />
        <WeatherHeader
          weather={weather}
          toUnit={toUnit}
          advice={name ? `${name}, ${advice.charAt(0).toLowerCase()}${advice.slice(1)}` : advice}
          dayOffset={dayOffset}
          onDayChange={setDayOffset}
          avatar={profile.avatar}
          onCity={() => setCityOpen(true)}
          onProfile={() => setProfileOpen(true)}
          onDetails={() => setDetailsOpen(true)}
          onTour={scrollToTop}
        />

        <View style={styles.page}>
          <TourTarget id="home-occasion" onActivate={scrollToTop}>
            <OccasionRail value={occasion} onChange={setOccasion} />
          </TourTarget>

          <TourTarget id="home-outfit" onActivate={scrollToTop}>
            {showWorn ? (
              <OutfitBoard items={wornItems.map((item) => ({ ...item, clean: true }))} style={{ height: cardHeight }} />
            ) : outfit ? (
              <OutfitSwipeDeck
                ref={deckRef}
                outfit={outfit}
                hasNext={queue.length > 1}
                onSwipe={handleSwipe}
                height={cardHeight}
                hookAt={hookPosition(occasion)}
              />
            ) : (
              <View style={[styles.empty, { height: cardHeight }]}>
                <Text style={styles.emptyTitle}>{items.length === 0 ? 'Ton dressing est vide' : 'Tu as tout vu'}</Text>
                <Text style={styles.emptyText}>
                  {items.length === 0
                    ? 'Ajoute un haut, un bas et des chaussures : ta première tenue apparaîtra ici.'
                    : dirtyCount > 0
                      ? `${dirtyCount} pièce${dirtyCount > 1 ? 's sont' : ' est'} à laver. Une fois propre${dirtyCount > 1 ? 's' : ''}, d’autres tenues seront possibles.`
                      : 'Ajoute des vêtements pour varier, ou reprends les tenues déjà passées.'}
                </Text>
                {items.length > 0 && <Button label="Revoir les tenues" kind="soft" onPress={resetDeck} />}
                <Button label={items.length === 0 ? 'Ajouter mes vêtements' : 'Ouvrir le dressing'} onPress={() => router.navigate('/wardrobe')} />
              </View>
            )}

            {showWorn ? (
              <View style={styles.actions}>
                <MaterialCommunityIcons name="check-circle" size={28} color={Palette.sun} />
                <Text style={styles.worn} numberOfLines={1} adjustsFontSizeToFit>Portée aujourd’hui</Text>
                <Button label="Changer" kind="soft" onPress={() => setChanging(true)} />
              </View>
            ) : outfit && (
              <View style={styles.actions}>
                <Pressable style={styles.roundButton} onPress={() => deckRef.current?.swipe('left')} accessibilityRole="button" accessibilityLabel="Passer cette tenue">
                  <MaterialCommunityIcons name="close" size={26} color={Palette.text} />
                </Pressable>
                {/* On ne porte que la tenue du jour ; celles des jours suivants se gardent en favori */}
                {dayOffset === 0 ? (
                  <>
                    <Button label="Je la porte" kind="sun" onPress={markWorn} style={styles.flex} />
                    <Pressable style={styles.roundButton} onPress={() => deckRef.current?.swipe('right')} accessibilityRole="button" accessibilityLabel="Garder cette tenue en favori">
                      <MaterialCommunityIcons name="heart-outline" size={26} color={Palette.accent} />
                    </Pressable>
                  </>
                ) : (
                  <Button label="Garder en favori" icon="heart-outline" onPress={() => deckRef.current?.swipe('right')} style={styles.flex} />
                )}
              </View>
            )}
          </TourTarget>

          {!showWorn && outfit && <Text style={styles.pieces}>{outfit.items.map((item, i) => (i ? TYPE_LABELS[item.type].toLowerCase() : TYPE_LABELS[item.type])).join(', ')}</Text>}
          {profile.calendarEnabled && calendarHint === occasion && (
            <Text style={styles.pieces}>Occasion trouvée dans ton calendrier</Text>
          )}

          {askComfort && (
            <Card style={styles.comfort}>
              <Text style={styles.comfortTitle}>{daysAgo(toRate.wornAt) === 0 ? 'Ta tenue, c’était comment ?' : 'Ta tenue d’hier, c’était comment ?'}</Text>
              <View style={styles.comfortChoices}>
                <Chip label="Trop froid" active={false} onPress={() => answerComfort(toRate.wornAt, 'too_cold')} />
                <Chip label="Bien" active={false} onPress={() => answerComfort(toRate.wornAt, 'good')} />
                <Chip label="Trop chaud" active={false} onPress={() => answerComfort(toRate.wornAt, 'too_hot')} />
              </View>
            </Card>
          )}

          {weather.hours?.length ? (
            <TourTarget id="home-hours" onActivate={() => scrollRef.current?.scrollToEnd()}>
              <Text style={styles.section}>Heure par heure</Text>
              <HourStrip hours={weather.hours} isToday={dayOffset === 0} toUnit={toUnit} />
            </TourTarget>
          ) : null}

          <Card style={styles.links}>
            <ListRow icon="creation" title="Demander au styliste" subtitle="Un entretien, un mariage, un doute…" onPress={() => setStylistOpen(true)} />
            <ListRow icon="calendar-week" title="Prévoir la semaine" subtitle="Sept jours de tenues selon la météo" onPress={() => setWeekOpen(true)} />
          </Card>
        </View>
      </ScrollView>

      <ProfileModal
        visible={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        update={updateProfile}
        onDataRestored={() => { reload(); reloadHistory(); }}
        // Laisse le profil se refermer avant d'ouvrir le tuto par-dessus l'app
        onShowTutorial={() => { setProfileOpen(false); setTimeout(startTour, 600); }}
      />
      <CityPickerModal visible={cityOpen} onClose={() => setCityOpen(false)} onSelect={chooseCity} />
      <WeatherDetailsModal visible={detailsOpen} onClose={() => setDetailsOpen(false)} weather={weather} unit={profile.unit} advice={advice} />
      <StylistModal visible={stylistOpen} onClose={() => setStylistOpen(false)} items={items} weather={weather} />
      <WeeklyPlanModal visible={weekOpen} onClose={() => setWeekOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  flex: { flex: 1 },
  content: { paddingBottom: TabBarSpace },
  aboveSky: { position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: Palette.black }, // visible en tirant pour actualiser
  page: { paddingHorizontal: 20, paddingTop: 6 },

  waitingText: { color: Palette.white, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  waitingButtons: { gap: 14 },
  cityFirst: { flexDirection: 'column-reverse' },

  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  roundButton: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: Palette.surfaceRaised,
    alignItems: 'center', justifyContent: 'center',
  },
  worn: { ...Type.section, flex: 1 },
  pieces: { color: Palette.textSecondary, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 12 },

  empty: { backgroundColor: Palette.surface, borderRadius: Radius.card, padding: 24, gap: 12, justifyContent: 'center' },
  emptyTitle: { ...Type.section, textAlign: 'center' },
  emptyText: { color: Palette.textSecondary, fontSize: 16, lineHeight: 22, textAlign: 'center' },

  comfort: { marginTop: 24, gap: 12 },
  comfortTitle: { ...Type.section },
  comfortChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { ...Type.section, marginTop: 28, marginBottom: 12 },
  links: { marginTop: 16, paddingVertical: 6 },
});
