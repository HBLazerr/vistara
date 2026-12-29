// App.js — Expo Snack single-file with Next Preview + Hold-to-Compare (stay-on-track fix)
import "react-native-gesture-handler";
import React, { useEffect, useState } from "react";
import {
  View, StyleSheet, Dimensions, ActivityIndicator, Alert, Text,
  Pressable, FlatList, AppState,
} from "react-native";
import * as MediaLibrary from "expo-media-library";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, runOnJS } from "react-native-reanimated";
import { GestureHandlerRootView } from "react-native-gesture-handler";

const { width, height } = Dimensions.get("window");
const SWIPE_THRESHOLD = width * 0.24;

const PREF_KEYS = { confirmDelete: "pref.confirmDelete", lastFilter: "pref.lastFilter", monthMode: "pref.monthMode", lastMonth: "pref.lastMonth" };
async function saveBool(k, v){ try{ await SecureStore.setItemAsync(k, v?"1":"0"); }catch{} }
async function loadBool(k, f=false){ try{ const v=await SecureStore.getItemAsync(k); return v==="1"?true:v==="0"?false:f; }catch{return f;} }
async function saveStr(k, v){ try{ if(v==null) return; await SecureStore.setItemAsync(k, String(v)); }catch{} }
async function loadStr(k, f=null){ try{ const v=await SecureStore.getItemAsync(k); return v??f; }catch{return f;} }

// FilterKey: "all" | "screenshots" | "selfies"
// MonthKey: "YYYY-MM"

export default function App() {
  const [permission, requestPermission] = MediaLibrary.usePermissions();
  const [assets, setAssets] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [filter, setFilter] = useState("all");
  const [albums, setAlbums] = useState({ screenshots: null, selfies: null });

  const [reviewByMonth, setReviewByMonth] = useState(false);
  const [months, setMonths] = useState([]);
  const [activeMonth, setActiveMonth] = useState(null);

  // NEW: cooldown to avoid focus-refresh jumping us to start after delete
  const [suppressRefreshUntil, setSuppressRefreshUntil] = useState(0);

  // gestures / compare
  const translateX = useSharedValue(0);
  const rotateZ = useSharedValue(0);
  const comparingSV = useSharedValue(0);
  const [isComparing, setIsComparing] = useState(false);

  useEffect(() => {
    (async () => {
      const [cd, lf, mm, lm] = await Promise.all([
        loadBool(PREF_KEYS.confirmDelete, false),
        loadStr(PREF_KEYS.lastFilter, "all"),
        loadBool(PREF_KEYS.monthMode, false),
        loadStr(PREF_KEYS.lastMonth, null),
      ]);
      setConfirmDelete(cd);
      setFilter(lf === "screenshots" || lf === "selfies" ? lf : "all");
      buildRecentMonths(24, lm);

      if (!permission?.granted) {
        const { status } = await requestPermission();
        if (status !== "granted") return;
      }
      await refreshAlbums();
      setReviewByMonth(mm);
      await loadMore(true, lf, mm, lm);
    })();
  }, [permission?.granted]);

  useEffect(() => void saveBool(PREF_KEYS.confirmDelete, confirmDelete), [confirmDelete]);
  useEffect(() => void saveStr(PREF_KEYS.lastFilter, filter), [filter]);
  useEffect(() => void saveBool(PREF_KEYS.monthMode, reviewByMonth), [reviewByMonth]);
  useEffect(() => { if (activeMonth) saveStr(PREF_KEYS.lastMonth, activeMonth); }, [activeMonth]);

  const active = assets[index];
  const prev = index > 0 ? assets[index - 1] : null;
  const next = assets[index + 1] ?? null;

  // === FOCUS REFRESH THAT PRESERVES POSITION & IGNORES RECENT ACTIONS ===
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (Date.now() < suppressRefreshUntil) return; // skip if we just deleted/kept
      refreshPreserveIndex();
    });
    return () => sub.remove();
  }, [filter, reviewByMonth, activeMonth, index, assets, suppressRefreshUntil]);

  /* ---------- helpers ---------- */
  function buildRecentMonths(count = 24, prefer = null) {
    const now = new Date(); const list = [];
    for (let i = 0; i < count; i++) list.push(fmtMonthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
    setMonths(list); setActiveMonth(prefer && list.includes(prefer) ? prefer : list[0]);
  }
  const fmtMonthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  function monthRange(key){ const [y,m]=key.split("-").map(Number); const s=new Date(y,m-1,1); const e=new Date(y,m,1); return {start:s.getTime(), end:e.getTime()}; }
  function monthKeyToLabel(key){ const [y,m]=key.split("-").map(Number); return new Date(y,m-1,1).toLocaleString(undefined,{month:"short",year:"numeric"}); }

  async function refreshAlbums() {
    const list = await MediaLibrary.getAlbumsAsync({ includeSmartAlbums: true });
    const by = (t) => list.find(a => a.title?.toLowerCase() === t.toLowerCase());
    const hasStr = (s) => list.find(a => a.title?.toLowerCase().includes(s));
    setAlbums({
      screenshots: by("Screenshots") || hasStr("screenshot") || hasStr("captura de pantalla") || null,
      selfies: by("Selfies") || hasStr("selfies") || hasStr("selfie") || null,
    });
  }

  function buildQueryOptions(initial, useFilter = filter, useMonthMode = reviewByMonth, monthKey = activeMonth) {
    const base = { mediaType: "photo", sortBy: [["creationTime", false]], first: initial ? 140 : 90, after: initial ? undefined : cursor?.endCursor };
    if (useMonthMode && monthKey){ const {start,end} = monthRange(monthKey); base.createdAfter = start; base.createdBefore = end; }
    let album = null;
    const has = (a) => Boolean(a && a.id);
    if (useFilter === "screenshots" && has(albums.screenshots)) album = albums.screenshots;
    if (useFilter === "selfies" && has(albums.selfies)) album = albums.selfies;
    return { base, album, useFilter };
  }

  async function loadMore(initial = false, useFilterParam = filter, useMonthMode = reviewByMonth, monthKey = activeMonth) {
    if (!permission?.granted) return;
    setLoading(true);
    const { base, album, useFilter } = buildQueryOptions(initial, useFilterParam, useMonthMode, monthKey);

    let page = album ? await MediaLibrary.getAssetsAsync({ ...base, album }) : await MediaLibrary.getAssetsAsync(base);
    let nextAssets = page.assets;

    if (useFilter === "screenshots" && !album) nextAssets = nextAssets.filter(a => (a.filename||"").toLowerCase().includes("screenshot"));
    else if (useFilter === "selfies" && !album) {
      const lower = (s) => s.toLowerCase();
      nextAssets = nextAssets.filter(a => { const f=lower(a.filename||""); return f.includes("selfie") || f.startsWith("img_e"); });
    }

    setCursor(page);
    setAssets(prev => initial ? nextAssets : [...prev, ...nextAssets]);
    if (initial) setIndex(0);
    setLoading(false);
  }

  // === Refetch first page but keep user position (even if current was deleted) ===
  async function refreshPreserveIndex() {
    if (!permission?.granted) return;
    const desiredIndex = index;
    const currentId = assets[index]?.id ?? null;

    const { base, album, useFilter } = buildQueryOptions(true);
    let page = album ? await MediaLibrary.getAssetsAsync({ ...base, album }) : await MediaLibrary.getAssetsAsync(base);
    let fresh = page.assets;

    if (useFilter === "screenshots" && !album) fresh = fresh.filter(a => (a.filename||"").toLowerCase().includes("screenshot"));
    else if (useFilter === "selfies" && !album) {
      const lower = (s) => s.toLowerCase();
      fresh = fresh.filter(a => { const f=lower(a.filename||""); return f.includes("selfie") || f.startsWith("img_e"); });
    }

    setCursor(page);
    setAssets(fresh);

    if (!fresh.length) { setIndex(0); return; }

    if (currentId) {
      const pos = fresh.findIndex(a => a.id === currentId);
      if (pos >= 0) { setIndex(pos); return; }
    }
    // Fallback: keep roughly same position
    setIndex(Math.min(desiredIndex, fresh.length - 1));
  }

  /* ---------- Gestures ---------- */
  const pan = Gesture.Pan()
    .onChange((e) => { if (comparingSV.value) return; translateX.value = e.translationX; rotateZ.value = e.translationX / 20; })
    .onEnd(() => {
      if (comparingSV.value) return;
      const x = translateX.value, left = x < -SWIPE_THRESHOLD, right = x > SWIPE_THRESHOLD;
      if (!left && !right) { translateX.value = withSpring(0); rotateZ.value = withSpring(0); return; }
      translateX.value = withTiming(right ? width * 1.2 : -width * 1.2, { duration: 160 }, () => runOnJS(handleAction)(right ? "keep" : "delete"));
    });

  const longPress = Gesture.LongPress()
    .minDuration(200)
    .onStart(() => { if (index <= 0) return; comparingSV.value = 1; runOnJS(setIsComparing)(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>{}); })
    .onEnd(() => { comparingSV.value = 0; runOnJS(setIsComparing)(false); })
    .onFinalize(() => { comparingSV.value = 0; runOnJS(setIsComparing)(false); });

  const combined = Gesture.Simultaneous(pan, longPress);
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }, { rotateZ: `${rotateZ.value}deg` }, { scale: 1 }] }));

  /* ---------- Actions ---------- */
  async function doDelete(asset) {
    try { await MediaLibrary.deleteAssetsAsync([asset.id]); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{}); }
    catch (e) { Alert.alert("Delete failed", e?.message ?? "Unknown error"); }
  }

  async function handleAction(action /* "keep" | "delete" */) {
    // Avoid focus refresh for a short window after any action
    setSuppressRefreshUntil(Date.now() + 2000);

    // Reset transforms for next frame
    translateX.value = 0; rotateZ.value = 0;

    if (action === "keep") {
      setIndex((i) => {
        const ni = i + 1;
        if (ni + 12 > assets.length && cursor?.hasNextPage) loadMore(false).catch(() => {});
        return ni;
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      return;
    }

    // DELETE: remove current item in-place and keep position
    const current = assets[index];
    const proceedDelete = async () => {
      await doDelete(current);

      // Build the new list and compute next index from the new length
      setAssets((prev) => {
        const arr = prev.slice();
        if (index >= 0 && index < arr.length) arr.splice(index, 1);
        const nextIdx = Math.min(index, Math.max(arr.length - 1, 0));
        // update index based on the NEW array length
        setIndex(nextIdx);
        // top-up if we're near the end of the new array
        if (nextIdx + 12 > arr.length && cursor?.hasNextPage) loadMore(false).catch(() => {});
        return arr;
      });
    };

    if (!confirmDelete) {
      await proceedDelete();
    } else {
      Alert.alert(
        "Delete this photo?",
        "This removes it from your camera roll. You can recover it from Photos > Recently Deleted for a limited time.",
        [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => proceedDelete() }]
      );
    }
  }

  /* ---------- UI helpers & handlers ---------- */
  const remaining = Math.max(assets.length - index, 0);

  async function switchFilter(next) {
    if (next === filter) return;
    setFilter(next); setAssets([]); setCursor(null); setLoading(true);
    await loadMore(true, next, reviewByMonth, activeMonth);
  }

  async function toggleMonthMode() {
    const next = !reviewByMonth;
    setReviewByMonth(next); setAssets([]); setCursor(null); setLoading(true);
    await loadMore(true, filter, next, activeMonth);
  }

  async function selectMonth(key) {
    if (key === activeMonth) return;
    setActiveMonth(key);
    if (!reviewByMonth) return;
    setAssets([]); setCursor(null); setLoading(true);
    await loadMore(true, filter, true, key);
  }

  function jumpToNext() {
    if (!assets[index + 1]) return;
    setSuppressRefreshUntil(Date.now() + 1500);
    setIndex((i) => {
      const ni = i + 1;
      if (ni + 12 > assets.length && cursor?.hasNextPage) loadMore(false).catch(() => {});
      return ni;
    });
    Haptics.selectionAsync().catch(() => {});
  }

  const displayAsset = isComparing && index > 0 ? assets[index - 1] : active;

  /* ---------- Renders ---------- */
  if (!permission?.granted) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={{ color: "#aaa", marginTop: 8 }}>Waiting for photo permissions…</Text>
        </View>
      </GestureHandlerRootView>
    );
  }
  if (loading && assets.length === 0) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={styles.center}><ActivityIndicator /></View>
      </GestureHandlerRootView>
    );
  }
  if (!active) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={styles.center}>
          <Text style={styles.doneTitle}>All caught up</Text>
          <Text style={styles.doneSub}>No more photos to review.</Text>
          <View style={{ height: 16 }} />
          <TopControls
            filter={filter}
            confirmDelete={confirmDelete}
            onToggleConfirm={() => setConfirmDelete((v) => !v)}
            onChangeFilter={switchFilter}
            reviewByMonth={reviewByMonth}
            onToggleMonthMode={toggleMonthMode}
          />
          {reviewByMonth && (
            <MonthBar months={months} active={activeMonth} onSelect={selectMonth} monthKeyToLabel={monthKeyToLabel} />
          )}
        </View>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <TopControls
          filter={filter}
          confirmDelete={confirmDelete}
          onToggleConfirm={() => setConfirmDelete((v) => !v)}
          onChangeFilter={switchFilter}
          reviewByMonth={reviewByMonth}
          onToggleMonthMode={toggleMonthMode}
        />
        {reviewByMonth && (
          <MonthBar months={months} active={activeMonth} onSelect={selectMonth} monthKeyToLabel={monthKeyToLabel} />
        )}
        <GestureDetector gesture={Gesture.Simultaneous(
          pan,
          Gesture.LongPress().minDuration(200)
            .onStart(() => { if (index <= 0) return; comparingSV.value = 1; runOnJS(setIsComparing)(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>{}); })
            .onEnd(() => { comparingSV.value = 0; runOnJS(setIsComparing)(false); })
            .onFinalize(() => { comparingSV.value = 0; runOnJS(setIsComparing)(false); })
        )}>
          <Animated.View style={[styles.card, cardStyle]}>
            {displayAsset && (
              <Image source={{ uri: displayAsset.uri }} style={styles.image} contentFit="contain" recyclingKey={displayAsset.id} />
            )}
            {isComparing && (
              <View style={styles.compareBadge}>
                <Text style={styles.compareText}>Comparing to previous</Text>
              </View>
            )}
          </Animated.View>
        </GestureDetector>

        {assets[index + 1] && (
          <Pressable onPress={jumpToNext} style={styles.nextPreviewWrap}>
            <Image source={{ uri: assets[index + 1].uri }} style={styles.nextPreview} contentFit="cover" recyclingKey={`next-${assets[index + 1].id}`} />
            <Text style={styles.nextHint}>Next</Text>
          </Pressable>
        )}

        <View style={styles.toolbar}>
          <ToolbarButton label="Keep →" onPress={() => handleAction("keep")} />
          <ToolbarButton label="← Delete" destructive onPress={() => handleAction("delete")} />
        </View>

        <View style={styles.remaining}><Text style={styles.remainingText}>{Math.max(assets.length - index, 0)} left</Text></View>
      </View>
    </GestureHandlerRootView>
  );
}

/* ------------------ UI Components & Styles (unchanged) ------------------ */
function TopControls({ filter, confirmDelete, onToggleConfirm, onChangeFilter, reviewByMonth, onToggleMonthMode, }) {
  return (
    <View style={styles.hud}>
      <View style={styles.chipsRow}>
        <Chip label="All" active={filter === "all"} onPress={() => onChangeFilter("all")} />
        <Chip label="Screenshots" active={filter === "screenshots"} onPress={() => onChangeFilter("screenshots")} />
        <Chip label="Selfies" active={filter === "selfies"} onPress={() => onChangeFilter("selfies")} />
        <Chip label={reviewByMonth ? "Month: ON" : "Month: OFF"} active={reviewByMonth} onPress={onToggleMonthMode} />
      </View>
      <Pressable onPress={onToggleConfirm}><Text style={[styles.hudText, { textDecorationLine: "underline" }]}>{confirmDelete ? "Confirm: ON" : "Confirm: OFF"}</Text></Pressable>
    </View>
  );
}
function MonthBar({ months, active, onSelect, monthKeyToLabel }) {
  return (
    <View style={styles.monthWrap}>
      <FlatList horizontal data={months} keyExtractor={(k) => k} showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => {
          const label = monthKeyToLabel(item); const isActive = item === active;
          return (<Pressable onPress={() => onSelect(item)} style={[styles.monthChip, isActive && styles.monthChipActive]}><Text style={[styles.monthText, isActive && styles.monthTextActive]}>{label}</Text></Pressable>);
        }} />
    </View>
  );
}
function Chip({ label, active, onPress }) {
  return (<Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}><Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text></Pressable>);
}
function ToolbarButton({ label, destructive, onPress }) {
  return (<Pressable onPress={onPress} style={[styles.toolBtn, destructive && styles.toolBtnDanger]}><Text style={[styles.toolBtnText, destructive && styles.toolBtnTextDanger]}>{label}</Text></Pressable>);
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#000" },
  doneTitle: { color: "#fff", fontSize: 22, fontWeight: "600" },
  doneSub: { color: "#bbb", marginTop: 6 },
  hud: { position: "absolute", top: 50, left: 12, right: 12, zIndex: 30, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  hudText: { color: "#fff", fontSize: 14 },
  chipsRow: { flexDirection: "row", gap: 6, backgroundColor: "rgba(255,255,255,0.06)", padding: 4, borderRadius: 999 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }, chipActive: { backgroundColor: "rgba(255,255,255,0.14)" },
  chipText: { color: "#ddd", fontSize: 13 }, chipTextActive: { color: "#fff", fontWeight: "600" },
  monthWrap: { position: "absolute", top: 94, left: 0, right: 0, zIndex: 25, paddingLeft: 10 },
  monthChip: { marginRight: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.06)" },
  monthChipActive: { backgroundColor: "rgba(255,255,255,0.16)" },
  monthText: { color: "#ddd", fontSize: 13 }, monthTextActive: { color: "#fff", fontWeight: "600" },
  card: { width, height, alignItems: "center", justifyContent: "center" },
  image: { width: "100%", height: "100%" },
  compareBadge: { position: "absolute", top: 130, alignSelf: "center", backgroundColor: "rgba(255,255,255,0.12)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  compareText: { color: "#fff", fontSize: 12 },
  nextPreviewWrap: { position: "absolute", bottom: 110, right: 16, alignItems: "center", zIndex: 35 },
  nextPreview: { width: 80, height: 120, borderRadius: 10, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" },
  nextHint: { color: "#ccc", fontSize: 11, marginTop: 6 },
  toolbar: { position: "absolute", bottom: 24, left: 16, right: 16, flexDirection: "row", justifyContent: "space-between", gap: 12 },
  toolBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center", backgroundColor: "rgba(255,255,255,0.08)" },
  toolBtnDanger: { backgroundColor: "rgba(255, 82, 82, 0.18)" },
  toolBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  toolBtnTextDanger: { color: "#ff8a80" },
  remaining: { position: "absolute", bottom: 90, left: 0, right: 0, alignItems: "center" },
  remainingText: { color: "#aaa", fontSize: 12 },
});
