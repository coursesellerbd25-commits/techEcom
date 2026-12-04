GRANT SELECT ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "admin read all profiles" ON public.profiles;

CREATE POLICY "admin read all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));s