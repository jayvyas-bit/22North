-- What a contact message is about (chosen on the form). Optional; older rows stay empty.
alter table public.contact_messages add column if not exists topic text check (topic is null or length(topic) <= 40);
