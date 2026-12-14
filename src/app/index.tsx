import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, AppState, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import { AnimatedSegmented } from '@/components/AnimatedSegmented';
import AuroraScreen from '@/components/AuroraScreen';
import { OutfitSwipeDeck } from '@/components/OutfitSwipeDeck';
import type { SwipeDeckHandle, SwipeDirection } from '@/components/OutfitSwipeDeck';
import ProfileModal from '@/components/ProfileModal';
import CityPickerModal from '@/components/CityPickerModal';
import { GlassCard } from '@/components/GlassCard';
import { RoundAction } from '@/components/RoundAction';
import StylistModal from '@/components/StylistModal';
import WeatherDetailsModal from '@/components/WeatherDetailsModal';
import { shouldShowTutorial, startTour, TourTarget } from '@/features/tutorial/tour';
import { STYLE_OPTIONS } from '@/constants/clothing';
import { Palette } from '@/constants/theme';
import MorningReminderModal from '@/features/notifications/MorningReminderModal';
import { useHistory } from '@/hooks/useHistory';
import { useProfile } from '@/hooks/useProfile';
import { useWardrobe } from '@/hooks/useWardrobe';
import { generateOutfit, outfitSignature } from '@/services/outfitGenerator';
import { refreshMorningReminders } from '@/services/morningReminder';
import { getCurrentWeather, saveLocation, WeatherError, type SavedLocation } from '@/services/weatherService';
import { weatherSymbol, weatherVisual } from '@/services/weatherIcon';
import { findCalendarOccasion } from '@/services/calendarOccasion';
import { updateDailyOutfitWidget } from '@/widgets/updateDailyOutfitWidget';
import { loadFavorites, loadHistory, saveFavorites } from '@/storage/wardrobeStorage';
import {
  loadComfortFeedback, loadLaundryThresholds, loadOutfitPreferences, recordOutfitPreference, saveComfortFeedback,
  type OutfitPreferences,
} from '@/storage/preferences';
import type { ComfortFeedback, Outfit, Style, Weather } from '@/types';

const DAYS: { key: string; label: string }[] = [
  { key: '0', label: 'Aujourd’hui' },
  { key: '1', label: 'Demain' },
  { key: '2', label: 'Après-demain' },
];

const DECK_SIZE = 2; // la tenue du dessus + celle qui attend derrière
const WIDGET_OUTFITS = 5;

/** Paysage de fond de l'accueil selon la température (°C). */
function temperatureBackground(celsius: number) {
  if (celsius <= 0) return require('@/assets/images/home/gel.jpg');
  if (celsius <= 10) return require('@/assets/images/home/froid.jpg');
  if (celsius <= 20) return require('@/assets/images/home/doux.jpg');
  if (celsius <= 28) return require('@/assets/images/home/chaud.jpg');
  return require('@/assets/images/home/canicule.jpg');
}

export default function HomeScreen() {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [occasion, setOccasion] = useState<Style>('casual');
  const [queue, setQueue] = useState<Outfit[]>([]);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [stylistOpen, setStylistOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [dayOffset, setDayOffset] = useState(0);
  const [calendarHint, setCalendarHint] = useState<Style | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [preferences, setPreferences] = useState<OutfitPreferences>({ liked: {}, rejected: {} });
  const [comfortBias, setComfortBias] = useState(0);
  const seenRef = useRef<Set<string>>(new Set());
  const deckRef = useRef<SwipeDeckHandle>(null);
  const scrollRef = useRef<ScrollView>(null);
  const hasWeatherRef = useRef(false);
  const calendarStyleRef = useRef<Style | null>(null);
  const [scrollY] = useState(() => new Animated.Value(0));

  const { items, reload, setClean } = useWardrobe();
  const { entries: history, reload: reloadHistory, addWorn } = useHistory();
  const { profile, update: updateProfile } = useProfile();

  const outfit = queue[0] ?? null;

  useFocusEffect(
    useCallback(() => {
      reload();
      reloadHistory();
    }, [reload, reloadHistory]),
  );
  useEffect(() => { loadOutfitPreferences().then(setPreferences); }, []);
  // Tuto de présentation : une seule fois, à la première ouverture de l'accueil
  useEffect(() => { shouldShowTutorial().then((show) => show && startTour()); }, []);
  useEffect(() => {
    loadComfortFeedback().then((entries) => {
      if (!entries.length) return;
      const recent = entries.slice(0, 12);
      setComfortBias(recent.reduce((sum, entry) => sum + (entry.feedback === 'too_cold' ? -1 : entry.feedback === 'too_hot' ? 1 : 0), 0) / recent.length * 3);
    });
  }, []);

  useEffect(() => {
    let active = true;
    const previousStyle = calendarStyleRef.current;
    if (!profile.calendarEnabled) {
      calendarStyleRef.current = null;
      if (previousStyle) setOccasion((current) => current === previousStyle ? profile.style : current);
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
        if (previousStyle) setOccasion((current) => current === previousStyle ? profile.style : current);
      }
    }).catch(() => {
      if (active) setCalendarHint(null);
    });
    return () => { active = false; };
  }, [dayOffset, profile.calendarEnabled, profile.style]);


  const loadWeather = useCallback(async () => {
    if (!hasWeatherRef.current) setLoading(true);
    setError(null);
    try {
      setWeather(await getCurrentWeather(dayOffset));
      hasWeatherRef.current = true;
    } catch (e) {
      setError(e instanceof WeatherError ? e.message : 'Erreur inattendue.');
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
    const coldOffset = profile.cold === 'frileux' ? -4 : profile.cold === 'chaud' ? 4 : 0;
    const next = generateOutfit(items, { ...weather, temperature: weather.temperature + coldOffset + comfortBias }, occasion, seen, history, preferences);
    if (next) seen.add(outfitSignature(next.items));
    return next;
  }, [history, items, occasion, weather, preferences, profile.cold, comfortBias]);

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
  }, [draw]);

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

  // Tenue portée : historique, puis on demande si les vêtements vont au sale
  const markWorn = async () => {
    if (!outfit) return;
    const ids = outfit.items.map((i) => i.id);
    const now = Date.now();
    await addWorn(ids);
    const [thresholds, allHistory] = await Promise.all([loadLaundryThresholds(), loadHistory()]);
    const dirtyIds = outfit.items.filter((item) => allHistory.filter((entry) => entry.itemIds.includes(item.id) && entry.wornAt > (item.lastWashedAt ?? 0)).length >= thresholds[item.type]).map((item) => item.id);
    if (dirtyIds.length) await setClean(dirtyIds, false);
    const recordFeedback = (comfort: ComfortFeedback) => {
      saveComfortFeedback({ wornAt: now, feedback: comfort, temperature: weather?.temperature ?? 20 }).catch(() => { });
      setComfortBias((bias) => Math.max(-5, Math.min(5, bias + (comfort === 'too_cold' ? -1 : comfort === 'too_hot' ? 1 : 0))));
    };
    Alert.alert('Comment était ta tenue ?', 'Ton retour aide à ajuster les prochaines recommandations.', [
      { text: 'Trop chaud', onPress: () => recordFeedback('too_hot') },
      { text: 'Bien', onPress: () => recordFeedback('good') },
      { text: 'Trop froid', onPress: () => recordFeedback('too_cold') },
    ]);
  };

  // ---------- Rendu ----------
  if (loading) {
    return (
      <AuroraScreen variant="hero">
        <View style={styles.center}><ActivityIndicator size="large" color={Palette.white} /></View>
      </AuroraScreen>
    );
  }
  if (!weather) {
    return (
      <AuroraScreen variant="hero">
        <View style={styles.center}>
          <MaterialCommunityIcons name="weather-cloudy-alert" size={48} color={Palette.white} />
          <Text style={styles.error}>{error ?? 'Météo indisponible.'}</Text>
          <Pressable style={styles.primaryBtn} onPress={loadWeather}>
            <Text style={styles.primaryBtnText}>Réessayer</Text>
          </Pressable>
          <Pressable onPress={() => setCityOpen(true)} hitSlop={10}>
            <Text style={styles.link}>Choisir une ville manuellement</Text>
          </Pressable>
        </View>
        <CityPickerModal visible={cityOpen} onClose={() => setCityOpen(false)} onSelect={chooseCity} />
      </AuroraScreen>
    );
  }

  // Icône du temps (soleil, nuage, pluie...) d'après le code météo
  const visual = weatherVisual(weather.weatherCode, weather.isDay ?? true);

  // Températures affichées selon l'unité choisie dans le profil
  const toUnit = (t: number) => Math.round(profile.unit === 'F' ? t * 9 / 5 + 32 : t);
  const low = weather.minTemperature ?? weather.temperature;
  const high = weather.maxTemperature ?? weather.temperature;
  const advice = weather.rainTime
    ? `Prends une veste légère : pluie vers ${weather.rainTime}.`
    : low < 12 ? 'Prends une veste chaude pour ce matin.'
      : high > 22 ? 'Une tenue légère devrait suffire cet après-midi.'
        : 'Une veste légère peut être utile ce matin.';
  const dayTitle = dayOffset === 0 ? 'Ta tenue du jour' : dayOffset === 1 ? 'Ta tenue de demain' : 'Ta tenue d’après-demain';

  return (
    <AuroraScreen variant="hero" scrollY={scrollY} backgroundImage={temperatureBackground(weather.temperature)}>
      <Animated.ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Palette.white} />}
      >
        {/* En-tête : profil, recherche de ville, rappel et favoris */}
        <View style={styles.header}>
          <TourTarget id="home-profile" onActivate={() => scrollRef.current?.scrollTo({ y: 0 })}>
            <Pressable style={styles.avatarBtn} onPress={() => setProfileOpen(true)} accessibilityLabel="Mon profil">
              {profile.avatar
                ? <Image source={{ uri: profile.avatar }} style={styles.avatar} />
                : <MaterialCommunityIcons name="account" size={26} color={Palette.white} />}
            </Pressable>
          </TourTarget>
          <Pressable style={styles.search} onPress={() => setCityOpen(true)} accessibilityLabel="Changer de ville">
            <MaterialCommunityIcons name="magnify" size={22} color={Palette.white} />
            <Text style={styles.searchText} numberOfLines={1}>Ville</Text>
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => setReminderOpen(true)} hitSlop={6} accessibilityLabel="Rappel du matin">
            <MaterialCommunityIcons name="bell" size={21} color={Palette.white} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => router.push('/outfits')} hitSlop={6} accessibilityLabel="Mes tenues">
            <MaterialCommunityIcons name="star" size={21} color={Palette.white} />
          </Pressable>
        </View>

        {error && <Text style={styles.softError}>{error}</Text>}

        {/* Ville et grande température fine, sous le ciel de nuit */}
        <TourTarget id="home-weather" onActivate={() => scrollRef.current?.scrollTo({ y: 0 })}>
        <View style={styles.hero}>
          <Text style={styles.heroCity} numberOfLines={1}>{weather.city?.split(',')[0] ?? 'Ma position'}</Text>
          <View style={styles.heroTempRow}>
            <Text style={styles.heroTemp} numberOfLines={1} adjustsFontSizeToFit>{toUnit(weather.temperature)}</Text>
            <Text style={styles.heroUnit}>°</Text>
          </View>
          <Text style={styles.heroLabel}>{visual.label}</Text>
          <Text style={styles.heroRange}>Max {toUnit(high)}°  ·  Min {toUnit(low)}°</Text>
          <View style={styles.heroPill}>
            <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color={Palette.white} />
            <Text style={styles.heroPillText}>{advice}</Text>
          </View>
        </View>

        </TourTarget>

        {/* Heure par heure : une pastille par heure, la première en surbrillance */}
        {weather.hours?.length ? (
          <TourTarget id="home-hours">
          <GlassCard style={styles.hoursCard}>
            <Text style={styles.cardTitle}>{dayOffset === 0 ? 'Heure par heure' : 'Heure par heure ce jour-là'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hoursRow}>
              {weather.hours.map((hour, i) => {
                const hourVisual = weatherVisual(hour.weatherCode, hour.isDay);
                const now = i === 0 && dayOffset === 0;
                return (
                  <View key={`${hour.time}-${i}`} style={[styles.hourPill, now && styles.hourPillNow]}>
                    <Text style={styles.hourTime}>{now ? 'Maint.' : `${Number(hour.time.slice(0, 2))} h`}</Text>
                    <MaterialCommunityIcons
                      name={hourVisual.name}
                      size={26}
                      color={now || hourVisual.color === Palette.textSecondary ? Palette.white : hourVisual.color}
                      accessibilityLabel={hourVisual.label}
                    />
                    {hour.rainChance >= 30 && <Text style={styles.hourRain}>{hour.rainChance} %</Text>}
                    <Text style={styles.hourTemp}>{toUnit(hour.temperature)}°</Text>
                  </View>
                );
              })}
            </ScrollView>
          </GlassCard>
          </TourTarget>
        ) : null}

        {/* Actions rapides */}
        <TourTarget id="home-actions">
        <View style={styles.actionsRow}>
          <RoundAction icon="creation" label="Styliste" onPress={() => setStylistOpen(true)} />
          <RoundAction icon="information-variant" label="Plus d’infos" onPress={() => setDetailsOpen(true)} />
          <RoundAction icon="autorenew" label="Nouvelle série" onPress={resetDeck} />
        </View>
        </TourTarget>

        <AnimatedSegmented options={DAYS} value={String(dayOffset)} onChange={(key) => setDayOffset(Number(key))} />
        <AnimatedSegmented options={STYLE_OPTIONS} value={occasion} onChange={setOccasion} />
        {profile.calendarEnabled && calendarHint && (
          <Text style={styles.calendarHint}>
            Occasion détectée dans ton calendrier · {STYLE_OPTIONS.find((item) => item.key === calendarHint)?.label}
          </Text>
        )}

        <Text style={styles.sectionTitle}>{dayTitle}{profile.name ? `, ${profile.name}` : ''}</Text>

        {outfit ? (
          <>
            <OutfitSwipeDeck
              ref={deckRef}
              outfit={outfit}
              hasNext={queue.length > 1}
              onSwipe={handleSwipe}
              caption={`${toUnit(weather.temperature)}° · ${STYLE_OPTIONS.find((o) => o.key === occasion)?.label ?? ''}`}
              weatherIcon={visual.name}
            />
            <TourTarget id="home-outfit" onActivate={() => scrollRef.current?.scrollToEnd()}>
            <View style={styles.swipeRow}>
              <Pressable style={styles.swipeBtn} onPress={() => deckRef.current?.swipe('left')} accessibilityLabel="Passer cette tenue">
                <MaterialCommunityIcons name="close" size={26} color={Palette.text} />
              </Pressable>
              <Pressable style={styles.wornBtn} onPress={markWorn} accessibilityLabel="Je porte cette tenue">
                <MaterialCommunityIcons name="check" size={20} color={Palette.black} />
                <Text style={styles.wornText}>Je la porte</Text>
              </Pressable>
              <Pressable
                style={[styles.swipeBtn, styles.keepBtn]}
                onPress={() => deckRef.current?.swipe('right')}
                accessibilityLabel="Garder cette tenue en favori"
              >
                <MaterialCommunityIcons name="heart" size={26} color={Palette.onAccent} />
              </Pressable>
            </View>
            </TourTarget>
          </>
        ) : (
          <TourTarget id="home-outfit" onActivate={() => scrollRef.current?.scrollToEnd()}>
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="hanger" size={36} color={Palette.textSecondary} />
            <Text style={styles.emptyText}>
              Plus de tenue à proposer. Ajoute des vêtements, lave ceux qui sont sales, ou revois les tenues déjà passées.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={resetDeck}>
              <Text style={styles.primaryBtnText}>Revoir les tenues</Text>
            </Pressable>
          </View>
          </TourTarget>
        )}
      </Animated.ScrollView>

      <MorningReminderModal visible={reminderOpen} onClose={() => setReminderOpen(false)} />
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
    </AuroraScreen>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 140, gap: 18 }, // marge basse : barre d'onglets
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  error: { fontSize: 16, textAlign: 'center', color: Palette.text },
  softError: { color: Palette.white, backgroundColor: 'rgba(255,107,122,0.25)', borderRadius: 14, padding: 10, overflow: 'hidden' },
  link: { color: Palette.white, fontWeight: '600', textDecorationLine: 'underline' },

  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarBtn: {
    width: 48, height: 48, borderRadius: 24, overflow: 'hidden',
    backgroundColor: Palette.overlay, alignItems: 'center', justifyContent: 'center',
  },
  avatar: { width: 48, height: 48 },
  search: {
    flex: 1, height: 48, borderRadius: 24, paddingHorizontal: 14, gap: 8,
    flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.overlay,
  },
  searchText: { flex: 1, color: 'rgba(255,255,255,0.75)', fontSize: 15, fontWeight: '500' },
  iconBtn: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: Palette.overlay, alignItems: 'center', justifyContent: 'center',
  },

  hero: { alignItems: 'center', paddingTop: 36, paddingBottom: 12, gap: 2 },
  heroCity: { color: Palette.white, fontSize: 32, fontWeight: '600', letterSpacing: -0.5 },
  heroTempRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  heroTemp: { color: Palette.white, fontSize: 112, lineHeight: 120, fontWeight: '200', letterSpacing: -4, flexShrink: 1 },
  heroUnit: { color: Palette.white, fontSize: 56, lineHeight: 72, fontWeight: '200', marginTop: 6 },
  heroLabel: { color: Palette.textSecondary, fontSize: 19, fontWeight: '600' },
  heroRange: { color: Palette.white, fontSize: 17, fontWeight: '600', marginTop: 2 },
  heroPill: {
    marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%',
    paddingHorizontal: 18, paddingVertical: 11, borderRadius: 999, backgroundColor: Palette.overlay,
  },
  heroPillText: { color: Palette.white, fontSize: 14, fontWeight: '600', flexShrink: 1 },

  hoursCard: { paddingHorizontal: 0, paddingBottom: 16, gap: 12 },
  cardTitle: { color: Palette.textSecondary, fontSize: 14, fontWeight: '600', paddingHorizontal: 18 },
  hoursRow: { paddingHorizontal: 14, gap: 10 },
  hourPill: {
    width: 62, paddingVertical: 14, borderRadius: 31, alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)',
  },
  hourPillNow: { backgroundColor: Palette.accent, borderColor: 'rgba(255,255,255,0.35)' },
  hourTime: { color: Palette.white, fontSize: 13, fontWeight: '600' },
  hourRain: { color: '#8FD3FF', fontSize: 11, fontWeight: '700', marginTop: -4 },
  hourTemp: { color: Palette.white, fontSize: 17, fontWeight: '600' },

  actionsRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  calendarHint: { color: Palette.accent, fontSize: 13, fontWeight: '600', marginTop: -8, textAlign: 'center' },

  sectionTitle: { fontSize: 22, fontWeight: '700', color: Palette.text, letterSpacing: -0.4, marginTop: 6 },
  swipeRow: { flexDirection: 'row', alignItems: 'center' },
  swipeBtn: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: Palette.surface, alignItems: 'center', justifyContent: 'center',
  },
  keepBtn: { backgroundColor: Palette.accent },
  wornBtn: {
    flex: 1, height: 60, borderRadius: 30, marginHorizontal: 12, backgroundColor: Palette.white,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  wornText: { color: Palette.black, fontSize: 16, fontWeight: '700' },

  emptyBox: { alignItems: 'center', gap: 14, paddingVertical: 28, paddingHorizontal: 16, backgroundColor: Palette.surface, borderRadius: 28 },
  emptyText: { color: Palette.textSecondary, textAlign: 'center' },
  primaryBtn: { backgroundColor: Palette.white, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 999 },
  primaryBtnText: { color: Palette.black, fontWeight: '700', fontSize: 15 },
});
