
CREATE TABLE public.user_programs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('beginner','condition')),
  goal TEXT,
  condition_slug TEXT,
  minutes_per_day INTEGER NOT NULL CHECK (minutes_per_day BETWEEN 5 AND 180),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_active_program_per_user ON public.user_programs(user_id) WHERE active;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_programs TO authenticated;
GRANT ALL ON public.user_programs TO service_role;
ALTER TABLE public.user_programs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own programs" ON public.user_programs FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.program_days (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  program_id UUID NOT NULL REFERENCES public.user_programs(id) ON DELETE CASCADE,
  day_num INTEGER NOT NULL CHECK (day_num BETWEEN 1 AND 30),
  is_rest BOOLEAN NOT NULL DEFAULT false,
  exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
  est_kcal NUMERIC(6,2) NOT NULL DEFAULT 0,
  est_minutes INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  actual_kcal NUMERIC(6,2) NOT NULL DEFAULT 0,
  UNIQUE (program_id, day_num)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.program_days TO authenticated;
GRANT ALL ON public.program_days TO service_role;
ALTER TABLE public.program_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own program days" ON public.program_days FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_programs p WHERE p.id = program_id AND p.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_programs p WHERE p.id = program_id AND p.user_id = auth.uid()));
