import { z } from "zod";
import { NotificationRecipientSchema, NotificationSettingsSchema, NotificationSettingsUpdateSchema } from "./notification_settings.schema";


/* SELECT */
export type NotificationSettings = z.infer<typeof NotificationSettingsSchema>;
export type NotificationRecipient = z.infer<typeof NotificationRecipientSchema>;

/* UPDATE */
export type NotificationSettingsUpdate = z.infer<typeof NotificationSettingsUpdateSchema>;
