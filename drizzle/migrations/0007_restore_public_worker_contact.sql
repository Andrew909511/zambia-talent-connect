CREATE OR REPLACE FUNCTION public.get_worker_contact(_worker_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT p.phone FROM public.profiles p
 WHERE p.id = _worker_id
 AND public.has_role(p.id, 'worker'::public.app_role)
 AND (p.is_public OR p.id = auth.uid())
$function$;
REVOKE ALL ON FUNCTION public.get_worker_contact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_worker_contact(uuid) TO anon, authenticated, service_role;