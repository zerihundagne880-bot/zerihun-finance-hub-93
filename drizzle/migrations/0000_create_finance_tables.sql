CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'ETB',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    left(coalesce(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', ''), 80)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  category text NOT NULL CHECK (char_length(category) BETWEEN 1 AND 40),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transactions_user_date_idx ON public.transactions (user_id, date DESC, id DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own transactions" ON public.transactions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own transactions" ON public.transactions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users edit own transactions" ON public.transactions FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own transactions" ON public.transactions FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  category text NOT NULL CHECK (char_length(category) BETWEEN 1 AND 40),
  limit_amount numeric(14,2) NOT NULL CHECK (limit_amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, category)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budgets TO authenticated;
GRANT ALL ON public.budgets TO service_role;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own budgets" ON public.budgets FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own budgets" ON public.budgets FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users edit own budgets" ON public.budgets FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own budgets" ON public.budgets FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE FUNCTION public.category_totals(from_date date, to_date date)
RETURNS TABLE (month text, type text, category text, total numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT to_char(t.date, 'YYYY-MM'), t.type, t.category, sum(t.amount)
  FROM public.transactions t
  WHERE t.user_id = (select auth.uid()) AND t.date >= from_date AND t.date < to_date
  GROUP BY 1, 2, 3
$$;
CREATE FUNCTION public.all_time_totals()
RETURNS TABLE (income numeric, expenses numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT coalesce(sum(t.amount) FILTER (WHERE t.type = 'income'), 0),
         coalesce(sum(t.amount) FILTER (WHERE t.type = 'expense'), 0)
  FROM public.transactions t
  WHERE t.user_id = (select auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.category_totals(date, date) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.all_time_totals() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.category_totals(date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.all_time_totals() TO authenticated, service_role;