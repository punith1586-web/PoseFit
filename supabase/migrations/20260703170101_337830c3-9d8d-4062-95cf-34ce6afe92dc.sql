
-- ENUMS
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TYPE public.sex_type AS ENUM ('male','female','other','prefer_not_to_say');
CREATE TYPE public.fitness_level AS ENUM ('beginner','intermediate','advanced');
CREATE TYPE public.condition_type AS ENUM ('knee','back','shoulder','hypertension','pregnancy','none');
CREATE TYPE public.session_status AS ENUM ('active','completed','abandoned');

-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  age INT CHECK (age >= 0 AND age <= 120),
  sex sex_type,
  height_cm NUMERIC(5,1),
  weight_kg NUMERIC(5,1),
  fitness_level fitness_level DEFAULT 'beginner',
  avatar_url TEXT,
  onboarded BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read"  ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile write" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- USER ROLES
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

-- HEALTH CONDITIONS
CREATE TABLE public.health_conditions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  condition condition_type NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, condition)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_conditions TO authenticated;
GRANT ALL ON public.health_conditions TO service_role;
ALTER TABLE public.health_conditions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own conditions" ON public.health_conditions FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- EXERCISES (public catalog)
CREATE TABLE public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  target_muscles TEXT[] NOT NULL DEFAULT '{}',
  tips TEXT[] NOT NULL DEFAULT '{}',
  default_reps INT NOT NULL DEFAULT 10,
  default_sets INT NOT NULL DEFAULT 3,
  met NUMERIC(4,1) NOT NULL DEFAULT 4.0,
  is_static BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.exercises TO anon, authenticated;
GRANT ALL ON public.exercises TO service_role;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read exercises" ON public.exercises FOR SELECT TO anon, authenticated USING (true);

-- SESSIONS
CREATE TABLE public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_id UUID REFERENCES public.exercises(id),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  total_reps INT NOT NULL DEFAULT 0,
  total_calories NUMERIC(6,2) NOT NULL DEFAULT 0,
  avg_form_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  duration_seconds INT NOT NULL DEFAULT 0,
  status session_status NOT NULL DEFAULT 'active'
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sessions" ON public.sessions FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX sessions_user_started ON public.sessions(user_id, started_at DESC);

-- REP EVENTS
CREATE TABLE public.rep_events (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  rep_number INT NOT NULL,
  form_score NUMERIC(5,2) NOT NULL,
  faults TEXT[] NOT NULL DEFAULT '{}'
);
GRANT SELECT, INSERT, DELETE ON public.rep_events TO authenticated;
GRANT ALL ON public.rep_events TO service_role;
ALTER TABLE public.rep_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own rep events" ON public.rep_events FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX rep_events_session ON public.rep_events(session_id);

-- ACHIEVEMENTS
CREATE TABLE public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (user_id, code)
);
GRANT SELECT, INSERT, DELETE ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own achievements" ON public.achievements FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- USER SETTINGS
CREATE TABLE public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  voice_enabled BOOLEAN NOT NULL DEFAULT true,
  voice_rate NUMERIC(3,2) NOT NULL DEFAULT 1.0,
  units TEXT NOT NULL DEFAULT 'metric',
  camera_facing TEXT NOT NULL DEFAULT 'user',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own settings" ON public.user_settings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- TRIGGERS
CREATE OR REPLACE FUNCTION public.update_updated_at() RETURNS TRIGGER LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER trg_profiles_upd BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER trg_settings_upd BEFORE UPDATE ON public.user_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- AUTO CREATE PROFILE + SETTINGS ON SIGNUP
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name) VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));
  INSERT INTO public.user_settings (user_id) VALUES (NEW.id);
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- SEED EXERCISES
INSERT INTO public.exercises (slug, name, category, description, difficulty, target_muscles, tips, default_reps, default_sets, met, is_static) VALUES
('squat','Bodyweight Squat','Legs','Classic lower-body builder. Stand facing the camera at 2m distance.','beginner',ARRAY['quads','glutes','hamstrings'],ARRAY['Keep chest up','Knees track over toes','Sit hips back'],12,3,5.0,false),
('pushup','Push-Up','Chest','Full-body pressing movement. Side-on to the camera works best.','intermediate',ARRAY['chest','triceps','core'],ARRAY['Straight line from head to heels','Elbows ~45°','Full range of motion'],10,3,8.0,false),
('lunge','Forward Lunge','Legs','Single-leg strength and balance.','intermediate',ARRAY['quads','glutes'],ARRAY['Front knee 90°','Back knee near floor','Torso upright'],10,3,4.0,false),
('plank','Plank','Core','Static core hold. Time-based instead of reps.','beginner',ARRAY['core','shoulders'],ARRAY['Straight body line','Neutral neck','Squeeze glutes'],30,3,3.0,true),
('shoulder-press','Overhead Press','Shoulders','Arms extend overhead — mimics dumbbell press.','intermediate',ARRAY['shoulders','triceps'],ARRAY['Press straight up','Avoid arching back'],10,3,4.5,false),
('bicep-curl','Bicep Curl','Arms','Elbow flexion movement.','beginner',ARRAY['biceps'],ARRAY['Elbows pinned','Control the descent'],12,3,3.5,false),
('jumping-jack','Jumping Jack','Cardio','Classic warm-up cardio.','beginner',ARRAY['full body'],ARRAY['Land softly','Full arm range'],20,3,8.0,false),
('high-knees','High Knees','Cardio','Fast-paced knee-drive cardio.','intermediate',ARRAY['legs','core'],ARRAY['Knees to hip height','Stay on balls of feet'],30,3,9.0,false);
