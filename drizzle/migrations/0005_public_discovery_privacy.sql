ALTER TABLE public.profiles ADD COLUMN is_public boolean NOT NULL DEFAULT true;
ALTER TABLE public.profiles ALTER COLUMN is_public SET DEFAULT false;
ALTER TABLE public.work_showcase ADD COLUMN is_public boolean NOT NULL DEFAULT false;
ALTER TABLE public.work_showcase ADD CONSTRAINT showcase_media_owned CHECK (media_url = '' OR media_url LIKE worker_id::text || '/%');
CREATE OR REPLACE FUNCTION public.list_workers()
RETURNS TABLE(id uuid, full_name text, location text, skills text[], province text, district text, town text, created_at timestamptz, about text, experience text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$ SELECT p.id, p.full_name, p.location, p.skills, p.province, p.district, p.town, p.created_at, p.about, p.experience
FROM public.profiles p WHERE p.is_public AND public.has_role(p.id,'worker'::public.app_role) ORDER BY p.created_at DESC LIMIT 500 $$;
CREATE OR REPLACE FUNCTION public.is_public_worker(_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = _id AND is_public) AND public.has_role(_id, 'worker'::public.app_role) $$;
REVOKE ALL ON FUNCTION public.is_public_worker(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_worker(uuid) TO anon, authenticated, service_role;
ALTER POLICY "Anyone can view worker showcases" ON public.work_showcase USING (is_public AND public.is_public_worker(worker_id));
CREATE OR REPLACE FUNCTION public.can_read_showcase_media(_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$ SELECT EXISTS(SELECT 1 FROM public.work_showcase w WHERE w.media_url = _path AND ((w.is_public AND public.is_public_worker(w.worker_id)) OR w.worker_id = auth.uid())) $$;
REVOKE ALL ON FUNCTION public.can_read_showcase_media(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_read_showcase_media(text) TO anon, authenticated, service_role;
ALTER POLICY "Anyone can view showcase media" ON storage.objects USING (bucket_id = 'showcase' AND public.can_read_showcase_media(name));
ALTER POLICY "Showcase media upload own folder" ON storage.objects WITH CHECK (bucket_id = 'showcase' AND (storage.foldername(name))[1] = auth.uid()::text AND public.has_role(auth.uid(), 'worker'::public.app_role));