GRANT SELECT, INSERT, UPDATE, DELETE
ON public.coupons
TO authenticated;

DROP POLICY IF EXISTS "admin manage coupons"
ON public.coupons;

CREATE POLICY "admin manage coupons"
ON public.coupons
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));