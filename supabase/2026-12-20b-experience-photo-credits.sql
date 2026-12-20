-- Photo credits for Things to do (needed for free Wikimedia Commons photos).
alter table public.experiences add column if not exists image_credit text;
alter table public.experiences add column if not exists image_source text;
