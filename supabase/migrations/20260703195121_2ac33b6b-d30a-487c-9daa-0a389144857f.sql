DELETE FROM public.program_days WHERE program_id IN (SELECT id FROM public.user_programs WHERE active = true);
UPDATE public.user_programs SET active = false WHERE active = true;