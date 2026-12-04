GRANT SELECT, INSERT, UPDATE, DELETE
ON public.campaigns
TO authenticated;

DROP POLICY IF EXISTS "admin manage campaigns"
ON public.campaigns;

CREATE POLICY "admin manage campaigns"
ON public.campaigns
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));