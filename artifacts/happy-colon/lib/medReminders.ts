import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export type ReminderType = "notification" | "alarm" | "none";
export type ReminderResult = "scheduled" | "off" | "denied" | "unsupported";

const DAY_KEYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; // Expo weekday = index + 1
/** Expo cannot set the phone's Clock alarm, so an "alarm" rings three times, a minute apart. */
const ALARM_REPEATS = 3;

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
}

export async function cancelMedReminders(medId: string) {
  if (Platform.OS === "web") return;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all
    .filter((n) => n.identifier.startsWith(`med-${medId}-`))
    .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

export async function scheduleMedReminders(med: {
  id: string; name: string; reminderTime: string; reminderDays: string[]; reminderType: ReminderType;
}): Promise<ReminderResult> {
  if (Platform.OS === "web") return "unsupported";
  await cancelMedReminders(med.id);
  if (med.reminderType === "none" || med.reminderDays.length === 0) return "off";

  const alarm = med.reminderType === "alarm";
  const channelId = alarm ? "med-alarms" : "med-reminders";
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: alarm ? "Medication alarms" : "Medication reminders",
      importance: alarm ? Notifications.AndroidImportance.MAX : Notifications.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: alarm ? [0, 800, 400, 800, 400, 800] : [0, 250],
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return "denied";

  const [hour, minute] = med.reminderTime.split(":").map(Number);
  const daily = med.reminderDays.length === 7;
  for (let ring = 0; ring < (alarm ? ALARM_REPEATS : 1); ring++) {
    const total = hour * 60 + minute + ring;
    const at = { hour: Math.floor(total / 60) % 24, minute: total % 60, channelId };
    const nextDay = total >= 1440 ? 1 : 0;
    for (const day of daily ? ["daily"] : med.reminderDays) {
      await Notifications.scheduleNotificationAsync({
        identifier: `med-${med.id}-${day}-${ring}`,
        content: {
          title: alarm ? "⏰ Medication alarm" : "Medication reminder",
          body: `Time to take ${med.name}`,
          sound: "default",
        },
        trigger: daily
          ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...at }
          : { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: ((DAY_KEYS.indexOf(day) + nextDay) % 7) + 1, ...at },
      });
    }
  }
  return "scheduled";
}
