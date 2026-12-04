
-- Allow authenticated users to perform updates at the SQL privilege level.
GRANT UPDATE ON public.orders TO authenticated;

-- Only admins can update orders.
CREATE POLICY "admin update orders"
ON public.orders
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
