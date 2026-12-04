GRANT SELECT, INSERT, UPDATE, DELETE
ON public.settings
TO authenticated;

DROP POLICY IF EXISTS "admin manage settings"
ON public.settings;

CREATE POLICY "admin manage settings"
ON public.settings
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));