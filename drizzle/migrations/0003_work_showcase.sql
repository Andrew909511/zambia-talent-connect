CREATE TABLE public.work_showcase (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL DEFAULT auth.uid(),
  media_url text NOT NULL DEFAULT '',
  media_type text NOT NULL DEFAULT 'none' CHECK (media_type IN ('none','image','video')),
  description text NOT NULL CHECK (char_length(description) BETWEEN 2 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX work_showcase_worker_idx ON public.work_showcase(worker_id, created_at DESC);
GRANT SELECT ON public.work_showcase TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.work_showcase TO authenticated;
GRANT ALL ON public.work_showcase TO service_role;
ALTER TABLE public.work_showcase ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view worker showcases" ON public.work_showcase FOR SELECT TO anon, authenticated USING (public.has_role(worker_id, 'worker'::app_role));
CREATE POLICY "Workers view own showcase" ON public.work_showcase FOR SELECT TO authenticated USING (worker_id = auth.uid());
CREATE POLICY "Workers add own showcase" ON public.work_showcase FOR INSERT TO authenticated WITH CHECK (worker_id = auth.uid() AND public.has_role(auth.uid(), 'worker'::app_role));
CREATE POLICY "Workers edit own showcase" ON public.work_showcase FOR UPDATE TO authenticated USING (worker_id = auth.uid()) WITH CHECK (worker_id = auth.uid());
CREATE POLICY "Workers delete own showcase" ON public.work_showcase FOR DELETE TO authenticated USING (worker_id = auth.uid());

CREATE POLICY "Showcase media upload own folder" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'showcase' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Showcase media delete own" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'showcase' AND (storage.foldername(name))[1] = auth.uid()::text);