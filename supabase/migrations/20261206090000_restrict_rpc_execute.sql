-- Restreint qui peut appeler les fonctions SECURITY DEFINER de réservation.
-- Aucune fonction n'est modifiée ; seuls les droits EXECUTE changent.
--
-- 1. Fonctions d'administration : réservées aux comptes connectés.
--    (Elles vérifient déjà admin_booking() ; on retire en plus l'accès anonyme.)
revoke execute on function public.admin_change_appointment(uuid, timestamp without time zone, boolean) from public, anon;
revoke execute on function public.admin_set_availability(timestamp without time zone, timestamp without time zone, text, text) from public, anon;
grant execute on function public.admin_change_appointment(uuid, timestamp without time zone, boolean) to authenticated;
grant execute on function public.admin_set_availability(timestamp without time zone, timestamp without time zone, text, text) to authenticated;

-- 2. Fonctions du tunnel public : l'accès anonyme est voulu (le site n'utilise
--    pas de clé service_role). On retire seulement le droit implicite PUBLIC et on
--    garde des droits explicites pour anon et authenticated.
revoke execute on function public.public_available_slots(text, date) from public;
revoke execute on function public.create_public_booking_once(uuid, text, timestamp with time zone, text, text) from public;
revoke execute on function public.claim_booking_notification_delivery(uuid, text, uuid) from public;
revoke execute on function public.complete_booking_notification_delivery(uuid, text, uuid, boolean, text, uuid) from public;
grant execute on function public.public_available_slots(text, date) to anon, authenticated;
grant execute on function public.create_public_booking_once(uuid, text, timestamp with time zone, text, text) to anon, authenticated;
grant execute on function public.claim_booking_notification_delivery(uuid, text, uuid) to anon, authenticated;
grant execute on function public.complete_booking_notification_delivery(uuid, text, uuid, boolean, text, uuid) to anon, authenticated;
