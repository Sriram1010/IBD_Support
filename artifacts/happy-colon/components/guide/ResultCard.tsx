import React, { useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import type { AiMealAssistantResult, AiMealSuggestion } from "@workspace/api-client-react";

import Colors from "@/constants/colors";

type Palette = typeof Colors.light;
type Tab = "overview" | "why" | "ideas";
export type Outcome = "worked_well" | "mixed" | "did_not_work";

const FIT: Record<string, string> = { good_fit: "Good fit", use_caution: "Use caution", high_caution: "High caution", unclear: "Unclear" };

export function ResultCard({ result, colors, onAddSuggestion, onSaveFeedback }: {
  result: AiMealAssistantResult;
  colors: Palette;
  onAddSuggestion: (s: AiMealSuggestion) => void;
  onSaveFeedback: (result: AiMealAssistantResult, outcome: Outcome, notes: string) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [openIdea, setOpenIdea] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const care = result.guidanceAction === "seek_care";
  const fitColor = result.personalFitLevel === "good_fit" ? colors.success
    : result.personalFitLevel === "use_caution" ? colors.warning
    : result.personalFitLevel === "high_caution" ? colors.destructive : colors.textSecondary;

  const bullets = (title: string, items: string[] | undefined, dot: string) => !!items?.length && (
    <View style={s.section}>
      <Text style={[s.sectionTitle, { color: colors.text }]}>{title}</Text>
      {items.map((item, i) => (
        <View key={i} style={s.bulletRow}>
          <View style={[s.bullet, { backgroundColor: dot }]} />
          <Text style={[s.body, { color: colors.textSecondary }]}>{item}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <Animated.View entering={FadeInDown.duration(300)} testID="assistant-result-card" style={[s.card, { backgroundColor: colors.card, borderColor: care ? colors.destructive : colors.card }]}>
      <Text style={[s.headline, { color: care ? colors.destructive : colors.text }]}>{result.headline}</Text>
      <View style={s.tags}>
        <View style={[s.tag, { backgroundColor: (care ? colors.destructive : fitColor) + "22" }]}>
          <Text style={[s.tagText, { color: care ? colors.destructive : fitColor }]}>{care ? "Seek care" : FIT[result.personalFitLevel] ?? "Unclear"}</Text>
        </View>
        {result.detectedFoods?.slice(0, 4).map((food) => (
          <View key={food} style={[s.tag, { backgroundColor: colors.inputBg }]}><Text style={[s.tagText, { color: colors.textSecondary }]}>{food}</Text></View>
        ))}
      </View>

      <View style={s.tabs}>
        {([["overview", "Overview"], ["why", "Why"], ["ideas", "Ideas"]] as const).map(([key, label]) => (
          <TouchableOpacity key={key} testID={`result-tab-${key}`} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} onPress={() => setTab(key)} style={[s.tab, { backgroundColor: tab === key ? colors.text : colors.inputBg }]}>
            <Text style={[s.tabText, { color: tab === key ? colors.background : colors.textSecondary }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "overview" && (
        <Animated.View entering={FadeIn.duration(200)} style={s.panel}>
          <Text style={[s.body, { color: colors.textSecondary }]}>{result.overview}</Text>
          {!!result.guidanceSummary && (
            <View style={[s.box, { backgroundColor: care ? colors.destructive + "18" : colors.inputBg }]}>
              <Text style={[s.body, { color: care ? colors.destructive : colors.text }]}>{result.guidanceSummary}</Text>
            </View>
          )}
          {bullets("Keep an eye on", result.watchFor, colors.warning)}
        </Animated.View>
      )}

      {tab === "why" && (
        <Animated.View entering={FadeIn.duration(200)} style={s.panel}>
          {result.evidence?.map((ev, i) => (
            <View key={i} style={s.evidence}>
              <Feather name={ev.signal === "support" ? "check-circle" : ev.signal === "caution" ? "alert-triangle" : "info"} size={16} color={ev.signal === "support" ? colors.success : ev.signal === "caution" ? colors.warning : colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={[s.sectionTitle, { color: colors.text }]}>{ev.title}</Text>
                <Text style={[s.body, { color: colors.textSecondary }]}>{ev.detail}</Text>
              </View>
            </View>
          ))}
          {bullets("Considerations", result.considerations, colors.teal)}
          <Text style={[s.meta, { color: colors.textSecondary }]}>
            Based on {result.contextUsed?.safeFoods || 0} safe foods, {result.contextUsed?.triggerFoods || 0} triggers, {result.contextUsed?.symptomCheckIns || 0} check-ins and {result.contextUsed?.learningEvents || 0} outcomes.
          </Text>
        </Animated.View>
      )}

      {tab === "ideas" && (
        <Animated.View entering={FadeIn.duration(200)} style={s.panel}>
          {bullets("What could help", result.swaps, colors.success)}
          {result.suggestions?.map((idea, i) => (
            <View key={i} style={[s.idea, { borderColor: colors.border }]}>
              <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: openIdea === i }} onPress={() => setOpenIdea(openIdea === i ? -1 : i)} style={s.ideaHead}>
                <Text style={[s.sectionTitle, { color: colors.text, flex: 1 }]}>{idea.title}</Text>
                <Feather name={openIdea === i ? "chevron-up" : "chevron-down"} size={16} color={colors.textSecondary} />
              </TouchableOpacity>
              {openIdea === i && (
                <>
                  <Text style={[s.body, { color: colors.textSecondary }]}>{idea.description}</Text>
                  <Text style={[s.body, { color: colors.textSecondary }]}><Text style={s.strong}>Ingredients: </Text>{idea.ingredients.join(", ")}</Text>
                  <Text style={[s.body, { color: colors.textSecondary }]}><Text style={s.strong}>Prep: </Text>{idea.preparation}</Text>
                  <Text style={[s.body, { color: colors.textSecondary }]}>{idea.rationale}</Text>
                  <TouchableOpacity accessibilityRole="button" onPress={() => onAddSuggestion(idea)} style={[s.button, { backgroundColor: colors.leafLight }]}>
                    <Feather name="plus" size={15} color={colors.leaf} /><Text style={[s.buttonText, { color: colors.leaf }]}>Add to Menu</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          ))}
          {!result.suggestions?.length && !result.swaps?.length && <Text style={[s.body, { color: colors.textSecondary }]}>No meal ideas for this answer.</Text>}
        </Animated.View>
      )}

      {!care && (
        <View style={[s.feedback, { borderTopColor: colors.border }]}>
          {saved ? (
            <Text style={[s.meta, { color: colors.success }]}>Saved to your learning history.</Text>
          ) : (
            <>
              <Text style={[s.sectionTitle, { color: colors.text }]}>{result.learningPrompt || "How did this work for you?"}</Text>
              <View style={s.tags}>
                {([["worked_well", "Worked well"], ["mixed", "Mixed"], ["did_not_work", "Did not work"]] as const).map(([key, label]) => (
                  <TouchableOpacity key={key} accessibilityRole="button" accessibilityState={{ selected: outcome === key }} onPress={() => setOutcome(key)} style={[s.choice, { borderColor: outcome === key ? colors.leaf : colors.border, backgroundColor: outcome === key ? colors.leafLight : "transparent" }]}>
                    <Text style={[s.tagText, { color: outcome === key ? colors.leaf : colors.textSecondary }]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {outcome && (
                <>
                  <TextInput value={notes} onChangeText={setNotes} multiline placeholder="Private notes (optional) · stays on this device" placeholderTextColor={colors.placeholder} style={[s.input, { backgroundColor: colors.inputBg, color: colors.text }]} />
                  <TouchableOpacity accessibilityRole="button" onPress={async () => { if (await onSaveFeedback(result, outcome, notes.trim())) setSaved(true); }} style={[s.button, { backgroundColor: colors.purple }]}>
                    <Text style={[s.buttonText, { color: colors.background }]}>Save</Text>
                  </TouchableOpacity>
                </>
              )}
            </>
          )}
        </View>
      )}
      <Text style={[s.meta, { color: colors.textSecondary }]}>{result.disclaimer} Not medical advice.</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 15, gap: 11 },
  headline: { fontSize: 18, lineHeight: 23, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -0.4 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9 },
  tagText: { fontSize: 11, fontWeight: "700" },
  tabs: { flexDirection: "row", gap: 6 },
  tab: { minHeight: 36, paddingHorizontal: 15, borderRadius: 18, justifyContent: "center" },
  tabText: { fontSize: 12, fontWeight: "800" },
  panel: { gap: 10 },
  section: { gap: 5 },
  sectionTitle: { fontSize: 13.5, fontWeight: "700", lineHeight: 19 },
  body: { flexShrink: 1, fontSize: 13.5, lineHeight: 20 },
  strong: { fontWeight: "700" },
  box: { borderRadius: 13, padding: 12 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  evidence: { flexDirection: "row", gap: 9, alignItems: "flex-start" },
  meta: { fontSize: 11, lineHeight: 16 },
  idea: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingBottom: 4, gap: 7 },
  ideaHead: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 42, borderRadius: 999, marginBottom: 6 },
  buttonText: { fontSize: 13, fontWeight: "800" },
  feedback: { borderTopWidth: 1, paddingTop: 11, gap: 9 },
  choice: { minHeight: 36, justifyContent: "center", paddingHorizontal: 11, borderRadius: 12, borderWidth: 1 },
  input: { minHeight: 56, borderRadius: 13, padding: 11, fontSize: 13, textAlignVertical: "top" },
});
